// AI Security Chatbot Widget logic
(function () {
    'use strict';

    document.addEventListener('DOMContentLoaded', () => {
        const trigger = document.getElementById('chatbotTrigger');
        const windowEl = document.getElementById('chatbotWindow');
        const closeBtn = document.getElementById('chatbotCloseBtn');
        const messagesContainer = document.getElementById('chatbotMessages');
        const inputField = document.getElementById('chatbotInput');
        const sendBtn = document.getElementById('chatbotSendBtn');
        const chipsContainer = document.getElementById('chatbotChips');

        // Auto-clean any legacy keys
        localStorage.removeItem('openrouter_api_key');
        localStorage.removeItem('openrouter_model');

        if (!trigger || !windowEl || !closeBtn || !messagesContainer || !inputField || !sendBtn || !chipsContainer) {
            return;
        }

        // ---- Real model metrics (fetched once from /api/insights) ----------
        let metricsCache = null;
        let metricsFetched = false;
        async function getMetrics() {
            if (metricsFetched) return metricsCache;
            metricsFetched = true;
            try {
                const res = await fetch('/api/insights');
                if (res.ok) {
                    metricsCache = await res.json();
                }
            } catch (e) {
                console.warn('Chatbot: could not load model metrics', e);
            }
            return metricsCache;
        }

        // Short definitions + example NSL-KDD labels for each attack family
        // (mirrors features.py:ATTACK_CATEGORIES, trimmed for the UI).
        const ATTACK_GLOSSARY = {
            DoS: {
                name: 'Denial of Service',
                desc: 'Floods a host with traffic to exhaust resources and deny access to legitimate users.',
                examples: 'neptune, smurf, teardrop, back'
            },
            Probe: {
                name: 'Probe / Reconnaissance',
                desc: 'Scans networks for open ports, live hosts and vulnerable services to plan a later attack.',
                examples: 'nmap, satan, ipsweep, portsweep'
            },
            R2L: {
                name: 'Remote-to-Local',
                desc: 'A remote attacker without an account gains local user access, often via weak credentials.',
                examples: 'guess_passwd, ftp_write, imap, warezclient'
            },
            U2R: {
                name: 'User-to-Root',
                desc: 'A local user exploits a vulnerability to escalate privileges to superuser/root.',
                examples: 'buffer_overflow, rootkit, loadmodule, perl'
            }
        };

        // Toggle chatbot window
        trigger.addEventListener('click', () => {
            windowEl.classList.add('chatbot-open');
            trigger.style.display = 'none';
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
        });

        closeBtn.addEventListener('click', () => {
            windowEl.classList.remove('chatbot-open');
            trigger.style.display = 'flex';
        });

        // Chatbot runs strictly in local Offline Mode (no settings pane or API keys).

        // Send message handlers
        sendBtn.addEventListener('click', handleUserSendMessage);
        inputField.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                handleUserSendMessage();
            }
        });

        // Default suggestion chips
        const defaultSuggestions = [
            { label: 'Explain Current Run', query: 'explain current run' },
            { label: 'Model Accuracy', query: 'how accurate is the model?' },
            { label: 'Block Malicious IP Command', query: 'how do i block an IP address using firewall commands?' },
            { label: 'Explain DoS Mitigation', query: 'what is DoS and how to mitigate it?' },
            { label: 'Model Specifications', query: 'how was this model trained?' },
            { label: 'What operations can you do?', query: 'what operations can you do?' }
        ];

        // Initialize Chatbot Welcome Message
        initChatbot();

        function initChatbot() {
            messagesContainer.innerHTML = '';
            // Warm up the metrics cache so model-stat questions answer instantly.
            getMetrics();
            addBotMessage(
                `Hi there! I am your <strong>Assistant</strong>. 🛡️<br><br>` +
                `I can analyze your traffic predictions, report the model's real accuracy & per-class scores, write firewall block commands, suggest mitigation steps, and explain attack families.<br><br>` +
                `How can I assist you with your cloud security operations today?`
            );
            renderSuggestionChips(defaultSuggestions);
        }

        function renderSuggestionChips(chips) {
            chipsContainer.innerHTML = '';
            chips.forEach(item => {
                const button = document.createElement('button');
                button.className = 'chatbot-chip';
                button.textContent = item.label;
                button.addEventListener('click', () => {
                    inputField.value = '';
                    addUserMessage(item.label);
                    processBotResponse(item.query);
                });
                chipsContainer.appendChild(button);
            });
        }

        function handleUserSendMessage() {
            const query = inputField.value.trim();
            if (!query) return;

            addUserMessage(query);
            inputField.value = '';
            
            setTimeout(() => {
                processBotResponse(query);
            }, 400);
        }

        function addUserMessage(text) {
            const msgEl = document.createElement('div');
            msgEl.className = 'chatbot-msg msg-user';
            msgEl.textContent = text;
            messagesContainer.appendChild(msgEl);
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
        }

        function addBotMessage(htmlContent) {
            const msgEl = document.createElement('div');
            msgEl.className = 'chatbot-msg msg-bot';
            msgEl.innerHTML = htmlContent;
            messagesContainer.appendChild(msgEl);
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
        }

        // Local rule-based responses
        async function processBotResponse(query) {
            const q = query.toLowerCase().trim();

            // 0a. GREETING / SMALL TALK
            if (/^(hi|hello|hey|yo|hola|good (morning|afternoon|evening)|greetings)\b/.test(q)) {
                addBotMessage(
                    `Hello! 👋 I'm your security assistant. I can break down your prediction runs, report the model's real accuracy, generate firewall rules, and explain attack families.<br><br>What would you like to start with?`
                );
                renderSuggestionChips([
                    { label: 'Explain Current Run', query: 'explain current run' },
                    { label: 'How accurate is the model?', query: 'how accurate is the model?' },
                    { label: 'What can you do?', query: 'what operations can you do?' }
                ]);
                return;
            }

            // 0b. THANKS
            if (/\b(thank|thanks|thx|ty|appreciate)\b/.test(q)) {
                addBotMessage(`You're welcome! 🙌 Stay safe out there — ask me anything else about your traffic or the model.`);
                return;
            }

            // 0c. IDENTITY
            if (q.includes('who are you') || q.includes('what are you') || q.includes('your name')) {
                addBotMessage(
                    `I'm the built-in <strong>Security Assistant</strong> for this Intrusion Detection System. 🤖<br><br>` +
                    `I run locally in your browser (Offline Mode) using rules grounded in this app's real model metrics.`
                );
                return;
            }

            // 1. HELP / OPERATIONS
            if (q.includes('operation') || q.includes('help') || q.includes('can you do') || q.includes('capabilities')) {
                addBotMessage(
                    `Here are the core security operations I can perform for you:<br>` +
                    `<ol style="margin-left: 20px; margin-top: 8px; font-size: 13px; line-height: 1.6;">` +
                    `<li><strong>Traffic Analysis:</strong> Type <em>"Explain current run"</em> to summarize active prediction records.</li>` +
                    `<li><strong>Firewall Code Generation:</strong> Ask <em>"Block IP 192.168.1.50"</em> to get ready-to-run <code>iptables</code> or <code>ufw</code> commands.</li>` +
                    `<li><strong>Mitigation Recommendations:</strong> Request defensive strategies for <strong>DoS, Probe, R2L, or U2R</strong> threat categories.</li>` +
                    `<li><strong>Model Performance:</strong> Ask <em>"How accurate is the model?"</em>, <em>"per-class scores"</em>, <em>"top features"</em> or <em>"confusion matrix"</em> for the real evaluation numbers.</li>` +
                    `<li><strong>Threat Lookup:</strong> After running a prediction, ask <em>"which attacks were found?"</em> or <em>"how bad is it?"</em>.</li>` +
                    `<li><strong>Algorithm Details:</strong> Enquire <em>"How was this model trained?"</em> to learn about parameters and dataset details.</li>` +
                    `</ol>`
                );
                renderSuggestionChips([
                    { label: 'How accurate is the model?', query: 'how accurate is the model?' },
                    { label: 'Explain Current Run', query: 'explain current run' },
                    { label: 'What is R2L?', query: 'what is r2l?' }
                ]);
                return;
            }

            // 2. EXPLAIN CURRENT RUN
            if (q.includes('explain current') || q.includes('summarize') || q.includes('current run') || q.includes('results')) {
                const results = window.currentResults;
                if (!results) {
                    addBotMessage(
                        `⚠️ <strong>No prediction data found in this view.</strong><br><br>` +
                        `Please upload and analyze a network traffic file in the <strong>Predict</strong> tab first, or click a past run in the <strong>History</strong> tab to load its results. Once loaded, ask me again and I will give you a full breakdown!`
                    );
                } else {
                    const attacks = results.attacks;
                    const total = results.total;
                    const rate = results.attack_rate;
                    const conf = results.avg_confidence;
                    
                    let breakdownHtml = '';
                    if (results.category_counts) {
                        breakdownHtml = '<ul>';
                        for (const [cat, val] of Object.entries(results.category_counts)) {
                            if (cat !== 'Normal') {
                                breakdownHtml += `<li style="font-size: 13px;"><strong>${cat}:</strong> ${val} incident(s)</li>`;
                            }
                        }
                        breakdownHtml += '</ul>';
                    }

                    let threatAlert = '';
                    if (attacks > 0) {
                        const highestSev = results.severity_counts['High'] ? 'HIGH' : (results.severity_counts['Medium'] ? 'MEDIUM' : 'LOW');
                        threatAlert = `🔥 <strong>Critical Warning:</strong> Detected ${attacks} attacks (${rate}% rate). The highest threat level is <strong>${highestSev}</strong>. I advise checking the suggested mitigation cards in the Predict tab.`;
                    } else {
                        threatAlert = `🟢 <strong>Security Status Safe:</strong> No threats detected. All ${total} connections are marked Normal.`;
                    }

                    addBotMessage(
                        `📊 <strong>Prediction Run Summary:</strong><br><br>` +
                        `• <strong>Total Connections:</strong> ${total}<br>` +
                        `• <strong>Malicious Attacks:</strong> ${attacks} (${rate}%)<br>` +
                        `• <strong>Normal Traffic:</strong> ${results.normal}<br>` +
                        `• <strong>Model Avg Confidence:</strong> ${conf.toFixed(1)}%<br><br>` +
                        (attacks > 0 ? `<strong>Attack Family Breakdown:</strong>${breakdownHtml}<br>` : '') +
                        threatAlert
                    );
                    // Pick the most common non-Normal category for a targeted chip.
                    let topCat = '';
                    if (results.category_counts) {
                        let best = -1;
                        for (const [cat, val] of Object.entries(results.category_counts)) {
                            if (cat !== 'Normal' && val > best) { best = val; topCat = cat; }
                        }
                    }
                    renderSuggestionChips(
                        attacks > 0
                            ? [
                                { label: 'Which attacks were found?', query: 'which attacks were found?' },
                                { label: 'How bad is it?', query: 'how bad is it?' },
                                { label: `Mitigate ${topCat || 'attacks'}`, query: `how do i mitigate ${topCat || 'these attacks'}?` }
                              ]
                            : [
                                { label: 'How accurate is the model?', query: 'how accurate is the model?' },
                                { label: 'What is a Probe attack?', query: 'what is a probe attack?' }
                              ]
                    );
                }
                return;
            }

            // 3. FIREWALL COMMAND GENERATION
            if (q.includes('block') || q.includes('iptables') || q.includes('firewall') || q.includes('ufw') || q.includes('command')) {
                const ipRegex = /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/;
                const match = query.match(ipRegex);
                const ip = match ? match[0] : '192.168.1.100';

                addBotMessage(
                    `🛡️ <strong>Firewall Rules Generated (Offline):</strong><br>` +
                    `Here are commands to block traffic from the malicious source IP: <code>${ip}</code><br><br>` +
                    `<strong>1. Linux iptables (Traditional)</strong><br>` +
                    `<pre style="background: rgba(44,37,32,0.06); padding: 8px; font-family: monospace; font-size: 12px; margin: 4px 0; border-radius: 4px; overflow-x: auto;">sudo iptables -A INPUT -s ${ip} -j DROP</pre>` +
                    `<span style="font-size: 11px; opacity:0.8;">Drops all inbound packets from this IP address immediately.</span><br><br>` +
                    `<strong>2. Linux UFW (Uncomplicated Firewall)</strong><br>` +
                    `<pre style="background: rgba(44,37,32,0.06); padding: 8px; font-family: monospace; font-size: 12px; margin: 4px 0; border-radius: 4px; overflow-x: auto;">sudo ufw deny from ${ip} to any</pre>` +
                    `<span style="font-size: 11px; opacity:0.8;">Simple rule addition for Ubuntu/Debian firewalls.</span><br><br>` +
                    `<strong>3. AWS Network ACL (NACL) Rule Recommendation</strong><br>` +
                    `<ul style="margin-left: 20px; font-size: 13px; line-height: 1.5;">` +
                    `<li>Create an <strong>Inbound Rule</strong> with a rule number lower than the default allow rule.</li>` +
                    `<li><strong>Source:</strong> <code>${ip}/32</code></li>` +
                    `<li><strong>Protocol:</strong> All Traffic</li>` +
                    `<li><strong>Action:</strong> DENY</li>` +
                    `</ul>`
                );
                return;
            }

            // 3b. ATTACK GLOSSARY (definition path — runs before mitigation so
            // "what is DoS" explains it, while "mitigate DoS" gives defenses).
            const askingDefinition = q.includes('what is') || q.includes('what are') ||
                q.includes('define') || q.includes('definition') || q.includes('meaning') ||
                q.includes('what does') || (q.includes('explain') && !q.includes('current') && !q.includes('run'));
            if (askingDefinition) {
                let famKey = null;
                if (q.includes('r2l') || q.includes('remote to local') || q.includes('remote-to-local')) famKey = 'R2L';
                else if (q.includes('u2r') || q.includes('user to root') || q.includes('privilege')) famKey = 'U2R';
                else if (q.includes('probe') || q.includes('scan') || q.includes('reconnaissance')) famKey = 'Probe';
                else if (q.includes('dos') || q.includes('denial of service') || q.includes('flood')) famKey = 'DoS';
                if (famKey) {
                    const g = ATTACK_GLOSSARY[famKey];
                    addBotMessage(
                        `📖 <strong>${famKey} — ${g.name}</strong><br><br>` +
                        `${g.desc}<br><br>` +
                        `<strong>Example NSL-KDD labels:</strong> <code>${g.examples}</code><br><br>` +
                        `Want defenses? Ask <em>"mitigate ${famKey}"</em>.`
                    );
                    renderSuggestionChips([
                        { label: `Mitigate ${famKey}`, query: `how do i mitigate ${famKey}?` },
                        { label: 'How accurate is the model?', query: 'how accurate is the model?' }
                    ]);
                    return;
                }
            }

            // 4. DoS MITIGATION
            if (q.includes('dos') || q.includes('denial of service') || q.includes('flood')) {
                addBotMessage(
                    `💥 <strong>Denial of Service (DoS) Mitigation Plan (Offline):</strong><br><br>` +
                    `DoS attacks flood server resources to deny access to legitimate users. Defend using these strategies:<br>` +
                    `<ol style="margin-left: 20px; font-size: 13px; line-height: 1.6; margin-top: 6px;">` +
                    `<li><strong>Implement Nginx Rate Limiting:</strong><br>` +
                    `Define a request zone limit in your configuration:<br>` +
                    `<pre style="background: rgba(44,37,32,0.06); padding: 4px; font-family: monospace; font-size: 11px; margin: 4px 0; overflow-x: auto;">limit_req_zone $binary_remote_addr zone=mylimit:10m rate=10r/s;</pre></li>` +
                    `<li><strong>TCP Syncookies:</strong> Enable syncookies on your OS to defend against SYN flood attacks:<br>` +
                    `<pre style="background: rgba(44,37,32,0.06); padding: 4px; font-family: monospace; font-size: 11px; margin: 4px 0; overflow-x: auto;">sudo sysctl -w net.ipv4.tcp_syncookies=1</pre></li>` +
                    `<li><strong>Cloud Proxy & Edge Filters:</strong> Route traffic through CDNs with dynamic shield mitigation, like AWS Shield or Cloudflare.</li>` +
                    `</ol>`
                );
                return;
            }

            // 5. PROBE MITIGATION
            if (q.includes('probe') || q.includes('scanning') || q.includes('scan') || q.includes('reconnaissance')) {
                addBotMessage(
                    `🔍 <strong>Network Probing / Scan Mitigation Plan (Offline):</strong><br><br>` +
                    `Probe attacks scan for open ports, services, and vulnerabilities. Reduce your attack surface:<br>` +
                    `<ul style="margin-left: 20px; font-size: 13px; line-height: 1.6; margin-top: 6px; list-style-type: disc;">` +
                    `<li><strong>Disable Ping Responses (ICMP):</strong> Block incoming ICMP echo requests to make hosts harder to discover:<br>` +
                    `<pre style="background: rgba(44,37,32,0.06); padding: 4px; font-family: monospace; font-size: 11px; margin: 4px 0; overflow-x: auto;">echo 1 > /proc/sys/net/ipv4/icmp_echo_ignore_all</pre></li>` +
                    `<li><strong>Port Knocking:</strong> Secure management ports (like SSH 22) using port knocking.</li>` +
                    `<li><strong>IP Whitelisting:</strong> Strict security groups restricting admin panels to designated IP ranges only.</li>` +
                    `</ul>`
                );
                return;
            }

            // 6. R2L MITIGATION
            if (q.includes('r2l') || q.includes('remote to local') || q.includes('password') || q.includes('brute')) {
                addBotMessage(
                    `🔑 <strong>Remote-to-Local (R2L) Mitigation Plan (Offline):</strong><br><br>` +
                    `R2L attacks focus on gaining unauthorized shell/user access from a remote IP.<br>` +
                    `<ol style="margin-left: 20px; font-size: 13px; line-height: 1.6; margin-top: 6px;">` +
                    `<li><strong>Install Fail2ban:</strong> Automatically ban IPs that show multiple failed logins:<br>` +
                    `<pre style="background: rgba(44,37,32,0.06); padding: 4px; font-family: monospace; font-size: 11px; margin: 4px 0; overflow-x: auto;">sudo apt install fail2ban</pre></li>` +
                    `<li><strong>Disable Password SSH:</strong> Enforce SSH key-based authentication only.</li>` +
                    `<li><strong>Enable MFA:</strong> Enforce Multi-Factor Authentication for cloud dashboard and terminal connections.</li>` +
                    `</ol>`
                );
                return;
            }

            // 7. U2R MITIGATION
            if (q.includes('u2r') || q.includes('privilege escalation') || q.includes('root access')) {
                addBotMessage(
                    `👑 <strong>User-to-Root (U2R) Privilege Escalation Mitigation (Offline):</strong><br><br>` +
                    `U2R exploits local vulnerabilities to escalate normal user privileges to superuser/root authority.<br>` +
                    `<ul style="margin-left: 20px; font-size: 13px; line-height: 1.6; margin-top: 6px; list-style-type: square;">` +
                    `<li><strong>Kernel Upkeep:</strong> Keep systems patched! Regular upgrades fix privilege escalation vulnerabilities:<br>` +
                    `<pre style="background: rgba(44,37,32,0.06); padding: 4px; font-family: monospace; font-size: 11px; margin: 4px 0; overflow-x: auto;">sudo apt update && sudo apt upgrade</pre></li>` +
                    `<li><strong>Restrict sudo privileges:</strong> Audit <code>/etc/sudoers</code> regularly.</li>` +
                    `<li><strong>Root Login Disabled:</strong> Never allow SSH direct root login.</li>` +
                    `</ul>`
                );
                return;
            }

            // 7c. THREAT LOOKUP over the loaded prediction run ----------------
            const isThreatLookup =
                q.includes('which attack') || q.includes('what attack') || q.includes('list attack') ||
                q.includes('what threat') || q.includes('which threat') || q.includes('categories found') ||
                q.includes('how bad') || q.includes('how severe') || q.includes('severity') ||
                q.includes('high severity') || q.includes('most dangerous') ||
                q.includes('is it safe') || q.includes('am i safe') || q.includes('are we safe') ||
                q.includes('any threat') || q.includes('any attack');
            if (isThreatLookup) {
                const results = window.currentResults;
                if (!results) {
                    addBotMessage(
                        `⚠️ <strong>No prediction run is loaded.</strong><br><br>` +
                        `Upload a traffic file in the <strong>Predict</strong> tab (or open a past run in <strong>History</strong>), then ask me again and I'll list the exact threats found.`
                    );
                    return;
                }

                const safetyQuestion = q.includes('is it safe') || q.includes('am i safe') ||
                    q.includes('are we safe') || q.includes('any threat') || q.includes('any attack');

                if (results.attacks === 0) {
                    addBotMessage(
                        `🟢 <strong>This run looks clean.</strong> All ${results.total} connections were classified as <strong>Normal</strong> — no attacks detected.`
                    );
                    return;
                }

                // Build a category breakdown with a one-line definition each.
                let listHtml = '<ul style="margin-left: 18px; margin-top: 6px; font-size: 13px; line-height: 1.6;">';
                for (const [cat, val] of Object.entries(results.category_counts || {})) {
                    if (cat === 'Normal') continue;
                    const g = ATTACK_GLOSSARY[cat];
                    const note = g ? ` — <span style="opacity:0.85;">${g.name}</span>` : '';
                    listHtml += `<li><strong>${cat}:</strong> ${val} incident(s)${note}</li>`;
                }
                listHtml += '</ul>';

                const sev = results.severity_counts || {};
                const highestSev = sev['High'] ? 'HIGH' : (sev['Medium'] ? 'MEDIUM' : 'LOW');
                const sevLine = `Severity mix → ` +
                    `🔴 High: ${sev['High'] || 0} · 🟠 Medium: ${sev['Medium'] || 0} · 🟡 Low: ${sev['Low'] || 0}.`;

                if (safetyQuestion) {
                    addBotMessage(
                        `🔴 <strong>Not fully safe.</strong> ${results.attacks} of ${results.total} connections (${results.attack_rate}%) were flagged as attacks. ` +
                        `Highest threat level present: <strong>${highestSev}</strong>.<br><br>${sevLine}`
                    );
                } else {
                    addBotMessage(
                        `🛡️ <strong>Threats in the current run (${results.attacks} of ${results.total}, ${results.attack_rate}%):</strong>` +
                        listHtml +
                        `${sevLine}<br><br>Ask <em>"mitigate &lt;category&gt;"</em> for defenses on any family above.`
                    );
                }
                renderSuggestionChips([
                    { label: 'Mitigate DoS', query: 'how do i mitigate dos?' },
                    { label: 'Mitigate Probe', query: 'how do i mitigate probe?' },
                    { label: 'Explain Current Run', query: 'explain current run' }
                ]);
                return;
            }

            // 7d. MODEL PERFORMANCE METRICS (real numbers from /api/insights) --
            const isPerfQuery =
                q.includes('accuracy') || q.includes('accurate') || q.includes('recall') ||
                q.includes('precision') || q.includes('f1') || q.includes('roc') ||
                q.includes('how good') || q.includes('how reliable') || q.includes('performance') ||
                q.includes('metric') || q.includes('per class') || q.includes('per-class') ||
                q.includes('which class') || q.includes('each class') || q.includes('weakest') ||
                q.includes('feature') || q.includes('importance') || q.includes('confusion') ||
                q.includes('false positive') || q.includes('false negative') || q.includes('threshold');
            if (isPerfQuery) {
                const m = await getMetrics();

                // Per-class breakdown
                if ((q.includes('per class') || q.includes('per-class') || q.includes('which class') ||
                     q.includes('each class') || q.includes('weakest')) && m && m.per_class) {
                    let rows = '<ul style="margin-left: 18px; margin-top: 6px; font-size: 13px; line-height: 1.6;">';
                    for (const [cls, s] of Object.entries(m.per_class)) {
                        rows += `<li><strong>${cls}:</strong> precision ${s.precision}% · recall ${s.recall}% · F1 ${s.f1}% <span style="opacity:0.7;">(n=${s.support})</span></li>`;
                    }
                    rows += '</ul>';
                    addBotMessage(
                        `📊 <strong>Per-class performance:</strong>${rows}` +
                        `<span style="font-size:12px; opacity:0.85;">Honest caveat: <strong>R2L</strong> and <strong>U2R</strong> have low recall (rare attacks with few training samples), so they're the hardest to catch — a known limitation of NSL-KDD models.</span>`
                    );
                    renderSuggestionChips([
                        { label: 'Top features', query: 'what are the top features?' },
                        { label: 'Confusion matrix', query: 'show the confusion matrix' }
                    ]);
                    return;
                }

                // Top features
                if ((q.includes('feature') || q.includes('importance')) && m && m.top_features) {
                    let rows = '<ol style="margin-left: 18px; margin-top: 6px; font-size: 13px; line-height: 1.6;">';
                    m.top_features.slice(0, 8).forEach(f => {
                        rows += `<li><code>${f.name}</code> — ${(f.importance * 100).toFixed(1)}%</li>`;
                    });
                    rows += '</ol>';
                    addBotMessage(
                        `🧭 <strong>Most influential features</strong> (Gini importance):${rows}` +
                        `<span style="font-size:12px; opacity:0.85;">These connection/host statistics drive most of the model's decisions.</span>`
                    );
                    return;
                }

                // Confusion matrix
                if ((q.includes('confusion') || q.includes('false positive') || q.includes('false negative')) && m && m.confusion_matrix) {
                    const c = m.confusion_matrix;
                    addBotMessage(
                        `🧮 <strong>Confusion matrix (attack vs normal):</strong><br><br>` +
                        `• ✅ True Negatives (normal called normal): <strong>${c.tn}</strong><br>` +
                        `• ✅ True Positives (attack caught): <strong>${c.tp}</strong><br>` +
                        `• ⚠️ False Positives (normal flagged as attack): <strong>${c.fp}</strong><br>` +
                        `• ❌ False Negatives (attack missed): <strong>${c.fn}</strong><br><br>` +
                        `<span style="font-size:12px; opacity:0.85;">Only ${c.fn} attacks slipped through — the threshold is tuned to keep false negatives low at the cost of some false positives.</span>`
                    );
                    return;
                }

                // Threshold / why recall-first
                if (q.includes('threshold')) {
                    const thr = m ? m.threshold : 0.0298;
                    addBotMessage(
                        `🎚️ <strong>Decision threshold:</strong> <code>${thr}</code><br><br>` +
                        `Instead of the default 0.5, this low threshold flags a connection as an attack at the slightest suspicion. ` +
                        `That deliberately favors <strong>recall</strong> (catching attacks) over precision — in intrusion detection, a missed attack is far costlier than a false alarm.`
                    );
                    return;
                }

                // Headline metrics (default performance answer)
                if (m) {
                    addBotMessage(
                        `📈 <strong>Model performance (real test metrics):</strong><br><br>` +
                        `• <strong>Accuracy:</strong> ${m.accuracy}%<br>` +
                        `• <strong>Recall (attack catch rate):</strong> ${m.recall}%<br>` +
                        `• <strong>Precision:</strong> ${m.precision}%<br>` +
                        `• <strong>F1 Score:</strong> ${m.f1}%<br>` +
                        `• <strong>ROC-AUC:</strong> ${m.roc_auc}%<br><br>` +
                        `<span style="font-size:12px; opacity:0.85;">The model is tuned for high recall (threshold ${m.threshold}) so it catches as many attacks as possible.</span>`
                    );
                    renderSuggestionChips([
                        { label: 'Per-class scores', query: 'show per-class scores' },
                        { label: 'Top features', query: 'what are the top features?' },
                        { label: 'Why recall-first?', query: 'explain the threshold' }
                    ]);
                } else {
                    addBotMessage(
                        `📈 <strong>Model performance:</strong><br><br>` +
                        `• Accuracy ≈ <strong>88.4%</strong>, Recall ≈ <strong>96.7%</strong>, Precision ≈ <strong>85.0%</strong>, F1 ≈ <strong>90.5%</strong>, ROC-AUC ≈ <strong>95.9%</strong>.<br><br>` +
                        `<span style="font-size:12px; opacity:0.8;">(Live metrics endpoint was unreachable, so these are the cached headline figures.)</span>`
                    );
                }
                return;
            }

            // 8. MODEL TRAINING / SPECIFICATIONS
            if (q.includes('model') || q.includes('train') || q.includes('algorithm') ||
                q.includes('dataset') || q.includes('nsl-kdd') || q.includes('extra tree') ||
                q.includes('random forest') || q.includes('parameters')) {
                const m = await getMetrics();
                const p = m && m.model_params ? m.model_params : null;
                const algo = p ? p.algorithm : 'Extra Trees';
                addBotMessage(
                    `🤖 <strong>Classifier specifications:</strong><br><br>` +
                    `• <strong>Algorithm:</strong> ${algo} Classifier (multi-class ensemble)<br>` +
                    (p ? `• <strong>Trees:</strong> ${p.n_estimators} · <strong>Max depth:</strong> ${p.max_depth} · <strong>Class weight:</strong> ${p.class_weight}<br>` : '') +
                    `• <strong>Target Classes:</strong> Normal, DoS, Probe, R2L, U2R<br>` +
                    `• <strong>Training Dataset:</strong> NSL-KDD (the de-duplicated benchmark intrusion dataset)<br>` +
                    `• <strong>Input features:</strong> 41 features — protocol type, service, flags, byte counts, error rates and host-based traffic statistics.` +
                    (m ? `<br>• <strong>Accuracy:</strong> ${m.accuracy}% · <strong>Recall:</strong> ${m.recall}%` : '')
                );
                renderSuggestionChips([
                    { label: 'How accurate is it?', query: 'how accurate is the model?' },
                    { label: 'Top features', query: 'what are the top features?' }
                ]);
                return;
            }

            // 9. GENERIC FALLBACK
            addBotMessage(
                `🤖 I'm not sure I fully understand that question in offline mode. Could you clarify, or try one of these queries?<br><br>` +
                `• <strong>"Explain current run"</strong> (To analyze loaded prediction results)<br>` +
                `• <strong>"How accurate is the model?"</strong> (Real accuracy, recall & per-class scores)<br>` +
                `• <strong>"Which attacks were found?"</strong> (Threats in the loaded run)<br>` +
                `• <strong>"Block IP 10.0.0.5"</strong> (To write firewall rules)<br>` +
                `• <strong>"What is R2L?"</strong> (Explain an attack family)`
            );
        }

        // Markdown-to-HTML parser
        function parseMarkdownToHtml(markdown) {
            if (!markdown) return '';
            let html = markdown;

            // Handle code blocks (```code```)
            html = html.replace(/```(?:[a-zA-Z0-9]+)?\n([\s\S]*?)\n```/g, (match, p1) => {
                return `<pre style="background: rgba(44,37,32,0.06); padding: 8px; font-family: monospace; font-size: 12px; margin: 6px 0; border-radius: 4px; overflow-x: auto; white-space: pre-wrap; word-break: break-all; border-left: 3px solid var(--accent);">${escapeHtml(p1)}</pre>`;
            });

            // Handle inline code (`code`)
            html = html.replace(/`([^`]+)`/g, (match, p1) => {
                return `<code style="background: rgba(44,37,32,0.06); padding: 2px 4px; font-family: monospace; font-size: 12px; border-radius: 3px; color: var(--accent);">${escapeHtml(p1)}</code>`;
            });

            // Handle bold (**bold**)
            html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

            // Handle bullet points
            html = html.replace(/^\s*[-*+]\s+(.+)$/gm, '<li>$1</li>');
            html = html.replace(/(<li>.*<\/li>)/s, '<ul style="margin-left: 20px; margin-top: 6px; margin-bottom: 6px;">$1</ul>');

            // Handle paragraphs/newlines
            html = html.replace(/\n/g, '<br>');

            return html;
        }

        function escapeHtml(s) {
            return String(s).replace(/[&<>"']/g, c => ({
                '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
            }[c]));
        }
    });
})();
