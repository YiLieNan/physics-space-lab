# -*- coding: utf-8 -*-
# 静态交叉核对（从 v0.15.0 的检查脚本整理入库）：
#   HTML 的 id / data-* ↔ JS 选择器；动线 act ↔ 跳转函数；登记表 qid ↔ 题库；概念 ↔ 首页进度节点；
#   每个 xxxView 必须是 main 的直接子节点；登记表里动手选择器指向的控件必须存在
import io, re, sys
root = sys.argv[1] if len(sys.argv) > 1 else "."
rd = lambda p: io.open(root + '/public/' + p, encoding='utf-8').read()
html, app, quiz, notes = rd('index.html'), rd('app.js'), rd('js/quiz.js'), rd('js/notes-map.js')
mods = {k: rd('js/' + k + '-lab.js') for k in ('latt', 'thermal', 'bloch', 'semi')}
PRE = {'latt': 'latt', 'thermal': 'th', 'bloch': 'bl', 'semi': 'sm'}   # 模块名 → data-* 前缀
html_ids = set(re.findall(r'id="([^"]+)"', html))
problems = []

# 0. 结构：每个页面 section 的父节点都是 main，标签配平
stack, parent, bad = [], {}, []
for m in re.finditer(r'<(/?)(section)\b[^>]*?(\bid="([^"]+)"[^>]*)?>', html):
    close, attrs, sid = m.group(1), m.group(3) or '', m.group(4)
    if close:
        if not stack: bad.append(m.start())
        else: parent[stack.pop()] = None
    else:
        if sid: parent[sid] = stack[-1] if stack else None
        stack.append(sid or '?section')
if stack: problems.append(('unclosed section', stack))
for sid, par in parent.items():
    if sid.endswith('View') and par is not None: problems.append(('view not top-level', sid, 'inside ' + str(par)))
print('sections:', len(parent), '| views:', sum(1 for s in parent if s.endswith('View')))

# 1. id
for name, src in list((k + '-lab', v) for k, v in mods.items()) + [('app', app)]:
    for i in sorted(set(re.findall(r"\$\('#([A-Za-z0-9_]+)'?\)", src))):
        if i not in html_ids and not re.search(r"\$\('#" + re.escape(i) + r"'\)\?", src):
            problems.append(('missing id', name, i))
    for i in sorted(set(re.findall(r"getElementById\('([A-Za-z0-9_]+)'\)", src))):
        if i not in html_ids: problems.append(('missing id', name, i))
# lattice-lab 用 set('id', ...) 写读数：这些 id 也要存在
for i in sorted(set(re.findall(r"set\('([A-Za-z0-9_]+)'", mods['latt']))):
    if i not in html_ids: problems.append(('missing set id', 'latt-lab', i))
# lab-kit 拼出来的 id：<前缀>StageTitle / Note / Overlay / Pause / Reset
for pre in ('bl', 'sm'):
    for suf in ('StageTitle', 'Note', 'Overlay', 'Pause', 'Reset'):
        if pre + suf not in html_ids: problems.append(('missing kit id', pre + suf))
    if ('data-%s-ctrl' % pre) not in html: problems.append(('missing attr', 'data-%s-ctrl' % pre))

# 2. data-* 属性
for key, src in mods.items():
    pfx = PRE[key]
    attrs = sorted(set(re.findall(r'data-(' + pfx + r'-[a-z]+)', src + notes)))
    for attr in attrs:
        vals = set(re.findall(r'data-' + attr + r'="([^"]*)"', src + notes))
        vals |= {sel.partition('=')[2].strip('"') for sel in re.findall(r"\[(data-" + attr + r"[^\]]*)\]", src + notes)}
        for v in sorted(vals):
            if v and '${' not in v and re.match(r'^[="\w.,-]+$', v) and ('data-%s="%s"' % (attr, v)) not in html:
                problems.append(('missing attr', key + '-lab', 'data-' + attr, v))
    modes = set(re.findall(r"(\w+): draw\w+", re.findall(r"const MODES = \{([^}]*)\}", src)[0]))
    for kind in ('ctrl', 'panel', 'mode'):
        tabs = re.findall(r'data-' + pfx + r'-' + kind + r'="([^"]+)"', html)
        if kind == 'mode' and len(tabs) != len(set(tabs)): problems.append(('duplicate tabs', key))
        for v in tabs:
            for one in v.split():
                if one not in modes: problems.append(('html mode not in MODES', key, kind, one))
        if len(tabs) < (len(modes) if kind == 'mode' else 1): problems.append(('missing ' + kind + ' blocks', key))
    print(key, 'modes:', sorted(modes), '| tabs:', len(re.findall(r'data-' + pfx + r'-mode="', html)))

# 3. 动线 act
route_ok = True
for key, pre in (('latt', 'latt'), ('thermal', 'thermal'), ('bloch', 'bloch'), ('semi', 'semi')):
    src = mods[key]
    handled = set(re.findall(r"act === '" + pre + r"([^']*)'", src)) | ({'-judge', '-judge-icos', '-judge-sum', '-judge-mix', '-judge-cos32'} if "act.startsWith('" + pre + "-judge')" in src else set())
    acts = set(re.findall(r"act: '" + pre + r"([^']*)'", quiz)) | set(re.findall(r"D\('" + key + r"', '" + pre + r"([^']*)'", notes)) | set(re.findall(r"act: '" + pre + r"([^']*)'", app))
    miss = sorted(a for a in acts if a not in handled)
    print('go' + key.title(), 'acts used:', len(acts), 'unhandled:', miss)
    if miss: problems.append(('unhandled acts', key, miss))
    if not re.search(r"startsWith\('" + pre + r"-'\)\) return go\w+\(a\)", app): problems.append(('routeGo', 'missing dispatch for ' + pre))

# 4. 登记表 qid
qids = re.findall(r"qid: '([^']+)'", quiz)
if len(qids) != len(set(qids)):
    problems.append(('duplicate qid', sorted(q for q in set(qids) if qids.count(q) > 1)))
qset = set(qids)
registry = 0
for m in re.finditer(r"P\('(c\d-\d\d)', '[^']*', '[^']*', '[^']*', '(\w+)', (null|D\([^)]*\)), \[([^\]]*)\]\)", notes):
    pid, status, demo, quiz_list = m.group(1), m.group(2), m.group(3), m.group(4)
    if demo == 'null' and not quiz_list: continue
    registry += 1
    for qid in re.findall(r"'([^']+)'", quiz_list):
        if qid not in qset: problems.append(('registry qid missing', pid, qid))
    if status == 'ok' and (demo == 'null' or not quiz_list): problems.append(('ok but incomplete', pid))
    if status != 'ok': problems.append(('not ok', pid, status))
print('registry points with demo:', registry, '| questions:', len(qids))
# 登记表 D() 的第四个参数是「动手」要高亮的控件选择器：逐个核对存在
for m in re.finditer(r"D\('(\w+)', '[^']*', '[^']*', '([^']*)'\)", notes):
    view, touch = m.group(1), m.group(2)
    for sel in [s.strip() for s in touch.split(',') if s.strip()]:
        ids_in = re.findall(r'#([A-Za-z0-9_]+)', sel)
        if ids_in: ok = all(i in html_ids for i in ids_in)   # 后代选择器：只核对其中每个 id
        am = re.match(r'^\[?(data-[\w-]+)(?:="?([\w.,-]+)"?)?\]?$', sel)
        if am: ok = ('data-' + am.group(1)[5:]) in html and (not am.group(2) or ('data-' + am.group(1)[5:] + '="' + am.group(2) + '"') in html)
        if not ok: problems.append(('touch selector not found', view, sel))
# labTouch / NOTES_OF 里出现的知识点 id 必须在登记表里
pids = set(re.findall(r"P\('(c\d-\d\d)'", notes))
for key, src in mods.items():
    for pid in set(re.findall(r"'(c\d-\d\d)'", src)):
        if pid not in pids: problems.append(('labTouch id unknown', key, pid))

# 5. 首页进度节点的概念必须在题库里出现
concepts = set(re.findall(r"concept: '([^']+)'", quiz))
for line in re.findall(r"concepts: \[([^\]]*)\]", app):
    for c in re.findall(r"'([^']+)'", line):
        if c not in concepts: problems.append(('overview concept has no question', c))
for must in ('pathStatusBloch', 'pathStatusSemi'):
    if ('id="%s"' % must) not in html: problems.append(('missing overview id', must))
    if not re.search(re.escape(must) + r"[\s\S]{0,200}concepts: \[", app): problems.append(('overview node not wired', must))
for nid in ('blochQuizState', 'semiQuizState'):
    if nid not in html_ids: problems.append(('missing quiz state id', nid))

# 首页路径卡片上的「N 个概念」必须等于真正跟踪的概念数（卡片写 8 而只跟踪 6，用户会以为少做了两条）
card_n = {j: int(n) for j, n in re.findall(r'<button class="path-card" data-jump="([^"]+)">[\s\S]*?<span>(\d+) 个概念', html)}
tracked_n = {k: len(re.findall(r"'([^']+)'", v)) for k, v in re.findall(r"id: 'pathStatus(\w+)', concepts: \[([^\]]*)\]", app)}
for jump, n in card_n.items():
    key = jump.capitalize()
    if key in tracked_n and tracked_n[key] != n: problems.append(('card concept count', jump, n, 'tracked', tracked_n[key]))
print('path cards:', len(card_n), '| tracked nodes:', len(tracked_n))

# 6. 题库：四个新页的题每题 go.act 都有 label
for grp in ('latt', 'thermal', 'bloch', 'semi'):
    block = re.search(r"^  " + grp + r": \[(.*?)^  \],", quiz, re.S | re.M).group(1)
    for q in re.finditer(r"qid: '([^']+)'(.*?)(?=qid: '|\Z)", block, re.S):
        if 'inmodule' in q.group(2): continue
        if 'options:' not in q.group(2) and "type: 'numeric'" not in q.group(2): problems.append(('question shape', q.group(1)))
        if "go: {" in q.group(2) and 'label:' not in q.group(2): problems.append(('go without label', q.group(1)))
        for c in re.findall(r"concept: '([^']+)'", q.group(2)):
            pass
    print(grp, 'questions in group:', len(re.findall(r"qid: '", block)), '| numeric:', len(re.findall(r"answer: ([-\d.]+), tol: ([\d.]+)", block)))
print('PROBLEMS:', problems if problems else 'none')
sys.exit(1 if problems else 0)
