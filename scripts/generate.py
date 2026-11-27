#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
3D 教师工作台 · 生成器
读取 workbench.json（班级 + 学生 + 模式 + 功能入口），
产出可部署的静态站点（index.html + app.js + vendor/three.module.js）。

用法：
  python generate.py --profile workbench.json --out ./示例班级3D工作台
  python generate.py --profile workbench.json --out ./示例班级3D工作台 --serve
"""
import argparse
import json
import os
import shutil
import sys
import http.server
import socketserver

SKILL_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def log(msg):
    print("[3d-workbench] " + msg, flush=True)


def sanitize(s):
    s = (s or '').strip().replace('/', '_').replace('\\', '_')
    return s[:60] or '工作台'


def build(profile, out_dir, serve=False, port=8000):
    """根据工作台字典生成站点。"""
    profile.setdefault('className', '我的班级')
    profile.setdefault('school', '')
    profile.setdefault('subject', '')
    profile.setdefault('welcome', '欢迎来到 3D 工作台')
    profile.setdefault('mode', 'lecture')
    profile.setdefault('modes', [])
    profile.setdefault('features', [])
    profile.setdefault('students', [])
    profile.setdefault('teacher', {'name': '老师', 'title': '班主任'})

    if not profile['students']:
        log("警告：没有学生数据，将生成空教室。")

    os.makedirs(out_dir, exist_ok=True)

    # 复制内置 three.js 与 app.js
    vendor_src = os.path.join(SKILL_DIR, 'vendor', 'three.module.js')
    vendor_dst = os.path.join(out_dir, 'vendor', 'three.module.js')
    os.makedirs(os.path.dirname(vendor_dst), exist_ok=True)
    shutil.copyfile(vendor_src, vendor_dst)
    shutil.copyfile(os.path.join(SKILL_DIR, 'templates', 'app.js'),
                    os.path.join(out_dir, 'app.js'))

    # 渲染 index.html
    with open(os.path.join(SKILL_DIR, 'templates', 'index.html'), 'r', encoding='utf-8') as f:
        html = f.read()
    html = (html
            .replace('__CLASSNAME__', profile['className'])
            .replace('__SCHOOL__', profile['school'])
            .replace('__SUBJECT__', profile['subject'])
            .replace('__WELCOME__', profile['welcome'])
            .replace('__PROFILE__', json.dumps(profile, ensure_ascii=False)))

    with open(os.path.join(out_dir, 'index.html'), 'w', encoding='utf-8') as f:
        f.write(html)

    log(f"已生成：{out_dir}")
    log(f"  - index.html ({len(html)} bytes)")
    log(f"  - app.js / vendor/three.module.js (内置离线)")
    log(f"班级：{profile['className']} · 学生 {len(profile['students'])} 人 · 模式 {len(profile['modes'])} 种")

    if serve:
        serve_site(out_dir, port)
    else:
        log("预览：在该目录执行 python -m http.server 8000 然后浏览器打开 http://localhost:8000")
        log("单文件分享：python pack_singlefile.py --src 本目录 --out 输出.html")


def generate(profile_path, out_dir, serve=False, port=8000):
    profile_path = os.path.abspath(profile_path)
    if not os.path.isfile(profile_path):
        log(f"错误：找不到 profile 文件：{profile_path}")
        sys.exit(1)
    with open(profile_path, 'r', encoding='utf-8-sig') as f:
        profile = json.load(f)
    build(profile, out_dir, serve, port)


def serve_site(out_dir, port):
    os.chdir(out_dir)
    handler = http.server.SimpleHTTPRequestHandler
    with socketserver.TCPServer(("", port), handler) as httpd:
        log(f"预览服务器已启动：http://localhost:{port}  （Ctrl+C 停止）")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            log("已停止预览服务器。")


def main():
    ap = argparse.ArgumentParser(description="生成 3D 教师工作台")
    ap.add_argument('--profile', required=True, help='workbench.json 路径')
    ap.add_argument('--out', default='./my-workbench', help='产出目录')
    ap.add_argument('--serve', action='store_true', help='生成后启动本地预览服务器')
    ap.add_argument('--port', type=int, default=8000, help='预览端口')
    args = ap.parse_args()
    generate(args.profile, args.out, args.serve, args.port)


if __name__ == '__main__':
    main()
