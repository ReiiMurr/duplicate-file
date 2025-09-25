const [form, resultsDiv, errorDiv, progressDiv, browseBtn, directoryInput] = 
    ['scanForm', 'results', 'error', 'progress', 'browseBtn', 'directory'].map(id => document.getElementById(id));

browseBtn.onclick = async () => {
    try {
        const res = await fetch('/api/browse', {method: 'POST'});
        const data = await res.json();
        if (data.success && data.directory) directoryInput.value = data.directory;
    } catch (e) { console.log('Browse failed'); }
};

form.onsubmit = async (e) => {
    e.preventDefault();
    const directory = directoryInput.value.trim();
    if (!directory) return alert('Masukkan direktori');
    
    progressDiv.style.display = 'block';
    resultsDiv.style.display = errorDiv.style.display = 'none';
    
    try {
        const res = await fetch('/api/scan', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({directory})
        });
        const data = await res.json();
        
        progressDiv.style.display = 'none';
        data.success ? showResults(data) : showError(data.error);
    } catch (e) { showError('Server error'); }
};

const showResults = (data) => {
    resultsDiv.style.display = 'block';
    if (!data.duplicates || !Object.keys(data.duplicates).length) {
        resultsDiv.innerHTML = '<p>✅ No duplicates found!</p>';
        return;
    }
    
    resultsDiv.innerHTML = `<h3>Found ${data.stats.duplicateGroups} duplicate groups</h3>` +
        Object.entries(data.duplicates).map(([hash, group], i) => 
            `<div class="duplicate-group">
                <div class="group-header">Group ${i+1} - ${group.files.length} files</div>
                ${group.files.sort((a, b) => a.length - b.length || a.localeCompare(b))
                    .map((f, j) => {
                        const safePath = f.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
                        const isOriginal = j === 0;
                        return `<div class="file-item">
                            <span>${isOriginal ? '📁' : '🔄'} ${f}</span>
                            <div class="file-actions">
                                <button onclick="openFile('${safePath}')">Open</button>
                                <button onclick="openFolder('${safePath}')">Folder</button>
                                ${!isOriginal ? `<button onclick="deleteFile('${safePath}')" class="btn-delete">Delete</button>` : ''}
                            </div>
                        </div>`
                    }).join('')}
            </div>`
        ).join('');
};

const showError = (msg) => {
    progressDiv.style.display = resultsDiv.style.display = 'none';
    errorDiv.style.display = 'block';
    errorDiv.textContent = '❌ ' + msg;
};

const apiCall = async (endpoint, path, errorMsg) => {
    try {
        const res = await fetch(endpoint, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({filepath: path})
        });
        const data = await res.json();
        if (!data.success) alert(errorMsg);
        return data;
    } catch (e) { alert(errorMsg); }
};

window.openFile = (path) => apiCall('/api/open', path, 'Failed to open file');
window.openFolder = (path) => apiCall('/api/open-folder', path, 'Failed to open folder');

window.deleteFile = async (path) => {
    if (!confirm('Delete this file?')) return;
    const data = await apiCall('/api/delete', path, 'Delete failed');
    if (data?.success) {
        document.querySelectorAll('.file-item').forEach(item => {
            if (item.textContent.includes(path)) item.remove();
        });
    }
};
