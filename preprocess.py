import pandas as pd
import re
import os
import json

folder = "/mnt/d/baokao"
file_admission = os.path.join(folder, "2025山东省夏季高考第一批次.xls")
file_segments = os.path.join(folder, "2025年夏季高考文化成绩一分一段表.xls")
output_js = os.path.join(folder, "data.js")

print("1. Loading 2025年夏季高考文化成绩一分一段表.xls...")
df_segments = pd.read_excel(file_segments, header=None)

# Extract mappings from Row 3 onwards
# Column 0: Score
# Column 2: All Cumulative Count
data_segments = df_segments.iloc[3:].copy()
data_segments[0] = pd.to_numeric(data_segments[0], errors='coerce')
data_segments[2] = pd.to_numeric(data_segments[2], errors='coerce')

# Sort by rank ascending (which means score descending)
score_rank_map = data_segments[[0, 2]].dropna().values.tolist()
score_rank_map = sorted(score_rank_map, key=lambda x: x[1])
print(f"Loaded {len(score_rank_map)} score-rank mappings.")

# Define the rank-to-score function
def rank_to_score(rank):
    if pd.isna(rank):
        return None
    for score, cumulative_rank in score_rank_map:
        if cumulative_rank >= rank:
            return int(score)
    # Return lowest score if rank is larger than any cumulative rank
    return int(score_rank_map[-1][0]) if score_rank_map else None

print("2. Loading 2025山东省夏季高考第一批次.xls...")
df_admission = pd.read_excel(file_admission, header=None)

# Row 1 is header: ['专业代号及名称', '院校代号及名称', '投档计划数', '最低位次']
data_admission = df_admission.iloc[2:].copy()
data_admission.columns = ['major_info', 'college_info', 'plan_count', 'min_rank']

# Convert columns
data_admission['plan_count'] = pd.to_numeric(data_admission['plan_count'], errors='coerce').fillna(0).astype(int)
data_admission['min_rank'] = pd.to_numeric(data_admission['min_rank'], errors='coerce')

print("3. Parsing and Cleaning College/Major codes and names...")
def parse_college(college_info):
    if pd.isna(college_info):
        return "", ""
    match = re.match(r'^([A-Z0-9]{4})(.*)$', str(college_info).strip())
    if match:
        return match.group(1), match.group(2)
    return "", str(college_info)

def parse_major(major_info):
    if pd.isna(major_info):
        return "", ""
    match = re.match(r'^([A-Z0-9]{2,3})(.*)$', str(major_info).strip())
    if match:
        return match.group(1), match.group(2)
    return "", str(major_info)

data_admission['college_code'], data_admission['college_name'] = zip(*data_admission['college_info'].apply(parse_college))
data_admission['major_code'], data_admission['major_name'] = zip(*data_admission['major_info'].apply(parse_major))

# Perform rank-to-score mapping
print("4. Mapping minimum ranks to 2025 scores...")
data_admission['min_score'] = data_admission['min_rank'].apply(rank_to_score)

# Define categories
CATEGORIES_MAP = {
    'L': '理工类',
    'W': '人文社科类',
    'J': '经管类',
    'M': '医学类',
    'A': '艺术体育类',
    'N': '农林牧渔类',
    'O': '其他类'
}

# Tagging function using refined keywords
def classify_major(row):
    major = row['major_name']
    college = row['college_name']
    
    categories = set()
    
    # Keyword sets
    medical_keywords = r'医学|药|临床|护理|针灸|口腔|麻醉|影像|预防医学|基础医学|儿科|妇产|生物医学|卫生|中医|制药|眼视光|康复|助产|智能医学|精神|检验'
    science_eng_keywords = r'计算机|软件|电子|通信|信息|自动化|机械|土木|电气|数学|物理|化学|生物|工程|技术|智能|网络|材料|地理|测绘|遥感|天文|大气|海洋|统计|航空|航天|微电子|数据科学|物联网|机器人|光电|仪器|兵器|安全|质量|营养|建筑|规划|交通|运输|能源|动力|核|物理|地球|环境|食品'
    humanities_keywords = r'文学|汉语言|英语|法学|历史|哲学|社会|政治|新闻|传播|翻译|德语|法语|日语|韩语|俄语|语言|文化|马克思|外交|国际关系|人类|知识产权|广告|出版|编辑|传媒|民族|法律|教育|心理'
    business_keywords = r'经济|金融|管理|会计|旅游|档案|图书馆|工商|商学|财政|税|审计|物流|物业|电商|国际贸易|精算|资产评估|保险|证券|投资|经贸'
    arts_sports_keywords = r'艺术|设计|音乐|美术|戏剧|舞蹈|播音|主持|表演|雕塑|动画|摄影|武术|体育|社会体育|运动'
    agri_forest_keywords = r'农|林|牧|渔|作物|园艺|植保|森林|动物医学|水产|草业|茶学|特产'
    
    # College boosters
    is_med_college = any(kw in college for kw in ['医', '药', '中医', '卫生'])
    is_agri_college = any(kw in college for kw in ['农业', '林业', '农学院'])
    is_art_college = any(kw in college for kw in ['艺术', '美术', '音乐', '戏剧', '体育', '体育学院'])
    is_normal_college = any(kw in college for kw in ['师范'])
    
    # 1. Medicine
    if re.search(medical_keywords, major) or (is_med_college and not re.search(r'英语|管理|经济|信息|计算机|法学', major)):
        categories.add('M')
        
    # 2. Science & Engineering
    if re.search(science_eng_keywords, major):
        categories.add('L')
        
    # 3. Humanities & Social Sciences
    if re.search(humanities_keywords, major):
        categories.add('W')
    elif is_normal_college and re.search(r'历史|地理|物理|化学|生物|数学|英语|语文|教育|思想政治', major) and '教育' in major:
        if re.search(r'数学|物理|化学|生物|地理', major):
            categories.add('L') # e.g. 数学教育
        else:
            categories.add('W') # e.g. 历史教育
    elif re.search(r'语文|历史|哲学|社会|外语|政治', major):
        categories.add('W')
        
    # 4. Economics & Management
    if re.search(business_keywords, major):
        categories.add('J')
        
    # 5. Arts & Sports
    if re.search(arts_sports_keywords, major) or is_art_college:
        categories.add('A')
        
    # 6. Agriculture & Forestry
    if re.search(agri_forest_keywords, major) or is_agri_college:
        categories.add('N')
        
    # Fallbacks if uncategorized
    if not categories:
        if any(w in major for w in ['数', '理', '化', '生', '工', '机', '电', '农', '医', '科']):
            categories.add('L')
        elif any(w in major for w in ['文', '史', '哲', '法', '语', '外', '艺', '体', '教', '社', '新', '传']):
            categories.add('W')
        elif any(w in major for w in ['经', '管', '商', '融', '会', '财', '销']):
            categories.add('J')
        else:
            categories.add('O')
            
    return list(categories)

print("5. Categorizing majors...")
data_admission['categories'] = data_admission.apply(classify_major, axis=1)

print("6. Grouping by college for compression...")
# Group by college code
colleges_dict = {}
for idx, row in data_admission.iterrows():
    c_code = row['college_code']
    c_name = row['college_name']
    
    if not c_code or pd.isna(row['min_rank']):
        continue # Skip rows without proper codes or ranks
        
    if c_code not in colleges_dict:
        colleges_dict[c_code] = {
            'c': c_code,
            'n': c_name,
            'm': []
        }
        
    major_obj = {
        'c': row['major_code'],
        'n': row['major_name'],
        'p': int(row['plan_count']),
        'r': int(row['min_rank']),
        's': int(row['min_score']) if not pd.isna(row['min_score']) else None,
        'g': row['categories']
    }
    colleges_dict[c_code]['m'].append(major_obj)

# Convert to list and sort by college code
colleges_list = list(colleges_dict.values())
colleges_list = sorted(colleges_list, key=lambda x: x['c'])

print(f"Total processed colleges: {len(colleges_list)}")
print(f"Total processed majors: {sum(len(c['m']) for c in colleges_list)}")

print("7. Writing data.js...")
js_content = f"""// Auto-generated data file for Shandong Gaokao Choice Query App
const GAOKAO_CATEGORIES = {json.dumps(CATEGORIES_MAP, ensure_ascii=False, indent=2)};

const GAOKAO_SEGMENTS = {json.dumps(score_rank_map, ensure_ascii=False, indent=None)};

const GAOKAO_DATA = {json.dumps(colleges_list, ensure_ascii=False, indent=None)};
"""

with open(output_js, 'w', encoding='utf-8') as f:
    f.write(js_content)

print(f"Success! Saved data file to {output_js} (Size: {os.path.getsize(output_js) / 1024 / 1024:.2f} MB)")
