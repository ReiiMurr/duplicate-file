from flask import Flask, request, jsonify, send_from_directory
import os, hashlib, sys, subprocess
from collections import defaultdict

app = Flask(__name__)

def find_duplicates(directory):
    size_groups = defaultdict(list)
    for root, _, files in os.walk(directory):
        for file in files:
            try:
                path = os.path.join(root, file)
                size = os.path.getsize(path)
                if size > 0: size_groups[size].append(path)
            except: pass
    
    duplicates = {}
    for size, files in size_groups.items():
        if len(files) > 1:
            hashes = {}
            for path in files:
                try:
                    with open(path, 'rb') as f:
                        h = hashlib.md5(f.read()).hexdigest()
                    if h in hashes:
                        if h not in duplicates:
                            duplicates[h] = {'size': size, 'files': [hashes[h]]}
                        duplicates[h]['files'].append(path)
                    else: hashes[h] = path
                except: pass
    
    return {'success': True, 'duplicates': duplicates, 'stats': {
        'duplicateGroups': len(duplicates),
        'duplicateFiles': sum(len(d['files'])-1 for d in duplicates.values())
    }}

@app.route('/')
def index(): return send_from_directory('.', 'index.html')
@app.route('/style.css')
def css(): return send_from_directory('.', 'style.css')
@app.route('/script.js')
def js(): return send_from_directory('.', 'script.js')

@app.route('/api/scan', methods=['POST'])
def scan():
    try:
        dir = request.get_json().get('directory', '.')
        return jsonify(find_duplicates(dir) if os.path.isdir(dir) else {'success': False, 'error': 'Invalid dir'})
    except Exception as e: return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/delete', methods=['POST'])
def delete():
    try:
        path = request.get_json().get('filepath')
        if os.path.isfile(path): os.remove(path); return jsonify({'success': True})
        return jsonify({'success': False, 'error': 'Invalid file'}), 400
    except Exception as e: return jsonify({'success': False, 'error': str(e)}), 500

def api_call(action):
    try:
        path = request.get_json().get('filepath')
        if not os.path.exists(path): return jsonify({'success': False}), 400
        action(path)
        return jsonify({'success': True})
    except Exception as e: return jsonify({'success': False}), 500

@app.route('/api/open', methods=['POST'])
def open_file():
    return api_call(lambda path: os.startfile(path) if sys.platform.startswith('win') 
                   else subprocess.run(['open', path] if sys.platform.startswith('darwin') 
                   else ['xdg-open', path]))

@app.route('/api/open-folder', methods=['POST'])
def open_folder():
    return api_call(lambda path: subprocess.run(f'explorer /select,"{os.path.normpath(path)}"', shell=True) 
                   if sys.platform.startswith('win') else subprocess.run(['open', '-R', path] 
                   if sys.platform.startswith('darwin') else ['xdg-open', os.path.dirname(path)]))

@app.route('/api/browse', methods=['POST'])
def browse():
    try:
        import tkinter as tk
        from tkinter import filedialog
        root = tk.Tk(); root.withdraw(); root.attributes('-topmost', True)
        folder = filedialog.askdirectory(); root.destroy()
        return jsonify({'success': True, 'directory': folder} if folder else {'success': False})
    except: return jsonify({'success': False}), 500

if __name__ == '__main__':
    print(" http://localhost:5000")
    app.run(debug=True, host='0.0.0.0', port=5000)
