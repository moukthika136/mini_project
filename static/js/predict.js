// ============================================================================
// GLOBAL STATE
// ============================================================================

let currentResults = null;
window.currentResults = null;
let currentPage = 1;
const rowsPerPage = 50;
let filteredPredictions = [];

// ============================================================================
// FILE UPLOAD HANDLING
// ============================================================================

const dragDropBox = document.getElementById('dragDropBox');
const fileInput = document.getElementById('fileInput');
const analyzeBtn = document.getElementById('analyzeBtn');
const fileNameDisplay = document.getElementById('fileName');

// Click to browse
dragDropBox.addEventListener('click', () => fileInput.click());

// Drag and drop
dragDropBox.addEventListener('dragover', (e) => {
    e.preventDefault();
    dragDropBox.classList.add('active');
});

dragDropBox.addEventListener('dragleave', () => {
    dragDropBox.classList.remove('active');
});

dragDropBox.addEventListener('drop', (e) => {
    e.preventDefault();
    dragDropBox.classList.remove('active');
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
        fileInput.files = files;
        onFileSelected();
    }
});

fileInput.addEventListener('change', onFileSelected);

function onFileSelected() {
    const file = fileInput.files[0];
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.csv') && !lower.endsWith('.txt')) {
        fileNameDisplay.textContent = 'Invalid file type. Use .csv or .txt';
        fileNameDisplay.style.color = '#f87171';
        fileNameDisplay.style.display = 'block';
        analyzeBtn.style.display = 'none';
        if (window.toast) window.toast('Invalid file type. Use .csv or .txt', 'error');
        return;
    }
    fileNameDisplay.textContent = `Selected: ${file.name}`;
    fileNameDisplay.style.color = '#4ade80';
    fileNameDisplay.style.display = 'block';
    analyzeBtn.style.display = 'block';
}

// ============================================================================
// ANALYSIS & PREDICTION
// ============================================================================

analyzeBtn.addEventListener('click', async () => {
    const file = fileInput.files[0];
    if (!file) {
        if (window.toast) window.toast('Please select a file first', 'error');
        return;
    }

    const formData = new FormData();
    formData.append('file', file);

    showLoadingSpinner(true);

    try {
        const response = await fetch('/api/predict', { method: 'POST', body: formData });
        const data = await response.json();

        if (!response.ok) {
            showLoadingSpinner(false);
            if (window.toast) window.toast(data.error || 'Prediction failed', 'error');
            return;
        }

        currentResults = data;
        window.currentResults = data;
        filteredPredictions = [...data.predictions];
        currentPage = 1;

        displayResults(data);
        showLoadingSpinner(false);
        if (window.toast) {
            const msg = data.attacks > 0
                ? `${data.attacks} attacks detected out of ${data.total} rows`
                : `No attacks detected (${data.total} rows scanned)`;
            window.toast(msg, data.attacks > 0 ? 'error' : 'success');
        }
    } catch (error) {
        console.error('Error:', error);
        if (window.toast) window.toast('Error processing file: ' + error.message, 'error');
        showLoadingSpinner(false);
    }
});

// ============================================================================
// DISPLAY RESULTS
// ============================================================================

function displayResults(results) {
    // Show results section
    document.getElementById('resultsSection').style.display = 'block';
    
    // Update summary cards (value is first child now)
    document.getElementById('totalRecords').textContent = results.total;
    document.getElementById('normalCount').textContent = results.normal;
    document.getElementById('attackCount').textContent = results.attacks;
    document.getElementById('avgConfidence').textContent = results.avg_confidence.toFixed(1) + '%';
    
    // Update severity counts
    document.getElementById('highCount').textContent = results.severity_counts['High'] || 0;
    document.getElementById('mediumCount').textContent = results.severity_counts['Medium'] || 0;
    document.getElementById('lowCount').textContent = results.severity_counts['Low'] || 0;
    
    // Display alert
    const alertBox = document.getElementById('alertBox');
    if (results.attacks > 0) {
        alertBox.className = 'alert-box danger';
        alertBox.innerHTML = `
            <strong>${results.attacks} attacks detected out of ${results.total} records (${results.attack_rate}%)</strong>
            <p>Review flagged connections above immediately</p>
        `;
    } else {
        alertBox.className = 'alert-box success';
        alertBox.innerHTML = '<strong>No attacks detected in this batch</strong>';
    }
    
    // Draw charts
    drawAttackChart(results);
    drawCategoryChart(results);
    
    // Display recommendations
    displaySuggestions(results);

    // Display predictions table
    displayPredictionsTable(results.predictions);
}

// ============================================================================
// CHARTS — Monochrome palette for Nextec-style design
// ============================================================================

let attackChart = null;
let categoryChart = null;

function drawAttackChart(results) {
    const ctx = document.getElementById('attackChart').getContext('2d');
    
    if (attackChart) {
        attackChart.destroy();
    }
    
    attackChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Normal', 'Attack'],
            datasets: [{
                data: [results.normal, results.attacks],
                backgroundColor: ['#529e68', '#b23b3b'],
                borderColor: '#ffffff',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: '#7c7267',
                        padding: 16,
                        font: { family: 'Inter', size: 12, weight: '500' },
                        usePointStyle: true,
                        pointStyle: 'rect'
                    }
                }
            }
        }
    });
}

function drawCategoryChart(results) {
    const ctx = document.getElementById('categoryChart').getContext('2d');
    
    if (categoryChart) {
        categoryChart.destroy();
    }
    
    const categories = Object.keys(results.category_counts);
    const counts = Object.values(results.category_counts);
    
    // Warm Light shades
    const colorMap = {
        'Normal': '#529e68',
        'DoS': '#c85a32',
        'Probe': '#d4a373',
        'R2L': '#b23b3b',
        'U2R': '#7c7267'
    };
    
    const colors = categories.map(cat => colorMap[cat] || '#8e8376');
    
    categoryChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: categories,
            datasets: [{
                label: 'Count',
                data: counts,
                backgroundColor: colors,
                borderColor: 'transparent',
                borderWidth: 0
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                x: {
                    ticks: { color: '#7c7267', font: { family: 'Inter', size: 11 } },
                    grid: { color: 'rgba(44,37,32,0.06)' }
                },
                y: {
                    ticks: { color: '#7c7267', font: { family: 'Inter', size: 12 } },
                    grid: { display: false }
                }
            }
        }
    });
}

// ============================================================================
// PREDICTIONS TABLE
// ============================================================================

function displayPredictionsTable(predictions) {
    updateTable();
    setupEventListeners();
}

function updateTable() {
    const tbody = document.getElementById('predictionsBody');
    tbody.innerHTML = '';
    
    const start = (currentPage - 1) * rowsPerPage;
    const end = start + rowsPerPage;
    const pagePredictions = filteredPredictions.slice(start, end);
    
    pagePredictions.forEach((pred) => {
        const tr = document.createElement('tr');
        
        const rowClass = pred.prediction === 'Attack' ? 'attack-row' : 'normal-row';
        tr.className = rowClass;
        
        // Severity badge — monochrome style
        const sevColor = getSeverityColor(pred.severity);
        tr.innerHTML = `
            <td>${pred.row}</td>
            <td><strong>${pred.prediction}</strong></td>
            <td>${pred.confidence}%</td>
            <td>${pred.category}</td>
            <td><span style="padding: 4px 12px; border: 1px solid ${sevColor}; color: ${sevColor}; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; font-family: 'JetBrains Mono', monospace;">${pred.severity}</span></td>
        `;
        
        tbody.appendChild(tr);
    });
    
    updatePagination();
}

function getSeverityColor(severity) {
    const colorMap = {
        'High': '#b23b3b',
        'Medium': '#d48c2a',
        'Low': '#d4a373',
        'Safe': '#529e68'
    };
    return colorMap[severity] || '#7c7267';
}

function updatePagination() {
    const totalPages = Math.ceil(filteredPredictions.length / rowsPerPage);
    const paginationDiv = document.getElementById('pagination');
    paginationDiv.innerHTML = '';
    
    // Previous button
    const prevBtn = document.createElement('button');
    prevBtn.textContent = 'Previous';
    prevBtn.disabled = currentPage === 1;
    prevBtn.addEventListener('click', () => {
        if (currentPage > 1) {
            currentPage--;
            updateTable();
            window.scrollTo(0, 0);
        }
    });
    paginationDiv.appendChild(prevBtn);
    
    // Page info
    const pageInfo = document.createElement('span');
    pageInfo.style.alignSelf = 'center';
    pageInfo.style.color = '#7c7267';
    pageInfo.style.fontSize = '12px';
    pageInfo.style.letterSpacing = '0.05em';
    pageInfo.style.fontFamily = "'JetBrains Mono', monospace";
    pageInfo.textContent = `${currentPage} / ${totalPages}`;
    paginationDiv.appendChild(pageInfo);
    
    // Next button
    const nextBtn = document.createElement('button');
    nextBtn.textContent = 'Next';
    nextBtn.disabled = currentPage === totalPages;
    nextBtn.addEventListener('click', () => {
        if (currentPage < totalPages) {
            currentPage++;
            updateTable();
            window.scrollTo(0, 0);
        }
    });
    paginationDiv.appendChild(nextBtn);
}

// ============================================================================
// SEARCH & FILTER
// ============================================================================

let _eventsBound = false;
function setupEventListeners() {
    if (_eventsBound) return;
    _eventsBound = true;
    const searchBox = document.getElementById('searchBox');
    const attacksOnlyFilter = document.getElementById('attacksOnlyFilter');

    if (searchBox) {
        const debounced = (window.debounce || ((fn) => fn))(applyFilters, 150);
        searchBox.addEventListener('input', debounced);
    }
    if (attacksOnlyFilter) {
        attacksOnlyFilter.addEventListener('change', applyFilters);
    }

    window.addEventListener('resize', () => {
        if (attackChart) attackChart.resize();
        if (categoryChart) categoryChart.resize();
    });
}

function applyFilters() {
    const searchTerm = document.getElementById('searchBox').value.toLowerCase();
    const attacksOnly = document.getElementById('attacksOnlyFilter').checked;
    
    filteredPredictions = currentResults.predictions.filter(pred => {
        const matchesSearch = !searchTerm || 
            pred.prediction.toLowerCase().includes(searchTerm) ||
            pred.category.toLowerCase().includes(searchTerm);
        
        const matchesFilter = !attacksOnly || pred.prediction === 'Attack';
        
        return matchesSearch && matchesFilter;
    });
    
    currentPage = 1;
    updateTable();
}

// ============================================================================
// DOWNLOAD RESULTS
// ============================================================================

document.getElementById('downloadBtn').addEventListener('click', () => {
    if (!currentResults) return;
    
    let csv = '#,Prediction,Confidence,Category,Severity\n';
    currentResults.predictions.forEach(pred => {
        csv += `${pred.row},${pred.prediction},${pred.confidence}%,${pred.category},${pred.severity}\n`;
    });
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ids_predictions.csv';
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
});

// ============================================================================
// LOADING SPINNER
// ============================================================================

function showLoadingSpinner(show) {
    const spinner = document.getElementById('loadingSpinner');
    if (show) {
        spinner.style.display = 'flex';
    } else {
        spinner.style.display = 'none';
    }
}

// ============================================================================
// SECURITY SUGGESTIONS & HISTORICAL RUN LOADING
// ============================================================================

function displaySuggestions(results) {
    const box = document.getElementById('suggestionsBox');
    const list = document.getElementById('suggestionsList');
    if (!box || !list) return;

    list.innerHTML = '';
    
    if (results.attacks === 0) {
        box.style.display = 'block';
        box.style.borderLeft = '4px solid var(--success)';
        
        list.innerHTML = `
            <div class="suggestion-item safe-info">
                <div>
                    <div class="suggestion-category" style="color: var(--success); font-weight: bold; border: 1px solid var(--success); background: rgba(82, 158, 104, 0.05);">System Safe</div>
                    <div class="suggestion-text">All monitored network traffic appears normal. No immediate malicious threat detected.</div>
                    <div class="suggestion-action" style="color: var(--success);">✓ Action: Continue routine log monitoring and verify security patch updates regularly.</div>
                </div>
            </div>
        `;
        return;
    }

    box.style.display = 'block';
    box.style.borderLeft = '4px solid var(--danger)';

    const categories = Object.keys(results.category_counts || {});

    // General high priority alert if High severity threats exist
    if (results.severity_counts['High'] && results.severity_counts['High'] > 0) {
        const item = document.createElement('div');
        item.className = 'suggestion-item high-threat';
        item.innerHTML = `
            <div>
                <div class="suggestion-category" style="color: var(--danger); font-weight: bold; border: 1px solid var(--danger); background: rgba(178, 59, 59, 0.05);">Critical Alert</div>
                <div class="suggestion-text" style="margin-top: 4px;"><strong>${results.severity_counts['High']} High Severity</strong> threat(s) detected. Compromise of host system resources is highly likely if left unaddressed.</div>
                <div class="suggestion-action" style="color: var(--danger); font-weight: bold; margin-top: 8px;">⚠️ Immediate Action: Isolate the affected IP addresses/ports and trigger incident response protocols immediately.</div>
            </div>
        `;
        list.appendChild(item);
    }

    // Category specific suggestions
    categories.forEach(cat => {
        if (cat === 'Normal') return;
        
        const count = results.category_counts[cat];
        
        if (cat === 'DoS') {
            const item = document.createElement('div');
            item.className = 'suggestion-item medium-threat';
            item.innerHTML = `
                <div>
                    <div class="suggestion-category" style="color: var(--warning); font-weight: bold; border: 1px solid var(--warning); background: rgba(212, 140, 42, 0.05);">Denial of Service (DoS)</div>
                    <div class="suggestion-text" style="margin-top: 4px;">Detected <strong>${count} DoS event(s)</strong>. These aim to make system services unavailable by flooding network resources.</div>
                    <div class="suggestion-action" style="margin-top: 8px;">🛡️ Recommended Mitigation:
                        <ul style="margin-left: 20px; margin-top: 6px; font-size: 13px; list-style-type: square; line-height: 1.5;">
                            <li>Configure firewalls (e.g., security groups or iptables) to drop traffic from the offending source IPs.</li>
                            <li>Enable rate-limiting/throttling on sensitive endpoints and network ports.</li>
                            <li>Verify cloud DDoS shield or CDN (e.g., Cloudflare, AWS Shield) is active.</li>
                        </ul>
                    </div>
                </div>
            `;
            list.appendChild(item);
        } else if (cat === 'Probe') {
            const item = document.createElement('div');
            item.className = 'suggestion-item low-threat';
            item.innerHTML = `
                <div>
                    <div class="suggestion-category" style="color: var(--secondary-accent); font-weight: bold; border: 1px solid var(--secondary-accent); background: rgba(212, 163, 115, 0.05);">Network Probing</div>
                    <div class="suggestion-text" style="margin-top: 4px;">Detected <strong>${count} Probe event(s)</strong> (scanning or host discovery). Attackers are actively mapping network topology and open ports.</div>
                    <div class="suggestion-action" style="margin-top: 8px;">🛡️ Recommended Mitigation:
                        <ul style="margin-left: 20px; margin-top: 6px; font-size: 13px; list-style-type: square; line-height: 1.5;">
                            <li>Block the probing IP addresses on perimeter firewalls.</li>
                            <li>Close unused ports and disable responses to ping/ICMP sweeps if not required.</li>
                            <li>Ensure server banners are hidden to prevent OS/version fingerprinting.</li>
                        </ul>
                    </div>
                </div>
            `;
            list.appendChild(item);
        } else if (cat === 'R2L') {
            const item = document.createElement('div');
            item.className = 'suggestion-item high-threat';
            item.innerHTML = `
                <div>
                    <div class="suggestion-category" style="color: var(--danger); font-weight: bold; border: 1px solid var(--danger); background: rgba(178, 59, 59, 0.05);">Remote-to-Local (R2L)</div>
                    <div class="suggestion-text" style="margin-top: 4px;">Detected <strong>${count} R2L attack(s)</strong>. Unauthorized attempts are being made to gain local access to the system from a remote machine.</div>
                    <div class="suggestion-action" style="margin-top: 8px;">🛡️ Recommended Mitigation:
                        <ul style="margin-left: 20px; margin-top: 6px; font-size: 13px; list-style-type: square; line-height: 1.5;">
                            <li>Enforce Multi-Factor Authentication (MFA) and strong password complexity policies.</li>
                            <li>Update and patch remote access services (SSH, FTP, Web servers) immediately.</li>
                            <li>Configure security groups to restrict SSH/FTP access only to authorized IP addresses.</li>
                        </ul>
                    </div>
                </div>
            `;
            list.appendChild(item);
        } else if (cat === 'U2R') {
            const item = document.createElement('div');
            item.className = 'suggestion-item high-threat';
            item.innerHTML = `
                <div>
                    <div class="suggestion-category" style="color: var(--danger); font-weight: bold; border: 1px solid var(--danger); background: rgba(178, 59, 59, 0.05);">User-to-Root (U2R)</div>
                    <div class="suggestion-text" style="margin-top: 4px;">Detected <strong>${count} U2R attack(s)</strong>. An attacker with local access is attempting to gain administrative (root) privileges.</div>
                    <div class="suggestion-action" style="margin-top: 8px;">🛡️ Recommended Mitigation:
                        <ul style="margin-left: 20px; margin-top: 6px; font-size: 13px; list-style-type: square; line-height: 1.5;">
                            <li>Audit sudo configuration and restrict permissions to execute commands with administrative rights.</li>
                            <li>Apply kernel security patches and system updates to patch privilege escalation exploits.</li>
                            <li>Implement system-level integrity monitoring tools (like AIDE or Tripwire).</li>
                        </ul>
                    </div>
                </div>
            `;
            list.appendChild(item);
        }
    });
}

document.addEventListener('DOMContentLoaded', () => {
    const params = new URLSearchParams(window.location.search);
    const runId = params.get('run_id');
    if (runId) {
        loadHistoricalRun(runId);
    }
});

async function loadHistoricalRun(runId) {
    showLoadingSpinner(true);
    try {
        const response = await fetch(`/api/history/${runId}`);
        if (!response.ok) {
            throw new Error('Historical run details not found');
        }
        const data = await response.json();
        
        currentResults = data;
        window.currentResults = data;
        filteredPredictions = [...data.predictions];
        currentPage = 1;

        displayResults(data);
        
        const fileNameDisplay = document.getElementById('fileName');
        fileNameDisplay.innerHTML = `
            <strong>Viewing Historical Run:</strong> ${escapeHtml(data.filename || 'Unnamed Run')} 
            <span style="opacity: 0.7; margin-left: 8px;">(${formatTimestamp(data.timestamp)})</span>
            <a href="/predict" style="margin-left: 16px; padding: 2px 8px; border: 1px solid var(--accent); font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; font-family: 'JetBrains Mono', monospace;">Clear View</a>
        `;
        fileNameDisplay.style.color = 'var(--accent)';
        fileNameDisplay.style.display = 'block';
        
        // Hide analyze button for historical view
        document.getElementById('analyzeBtn').style.display = 'none';
        
        if (window.toast) {
            window.toast(`Loaded historical run #${runId} successfully`, 'success');
        }
    } catch (error) {
        console.error('Error loading historical run:', error);
        if (window.toast) window.toast('Error loading history run: ' + error.message, 'error');
    } finally {
        showLoadingSpinner(false);
    }
}

function formatTimestamp(iso, short = false) {
    if (!iso) return '—';
    try {
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return iso;
        if (short) return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        return d.toLocaleString();
    } catch (_) {
        return iso;
    }
}

function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
}