// Chart Show krega..
let pieChartInstance = null;
let barChartInstance = null;

function formatCurrency(amount) {
    if (amount === undefined || amount === null) return '-';
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0
    }).format(amount);
}

function handleFileUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.name.endsWith('.csv')) {
        alert("Please upload a CSV file.");
        return;  
    }

    const formData = new FormData();
    formData.append('file', file);

    const statusEl = document.getElementById('upload-status');
    const contentEl = document.getElementById('dashboard-content');
    //Safety Chekc..
    if(statusEl) statusEl.style.display = 'block';
    
    fetch('/upload', {
        method: 'POST',
        body: formData
    })
    .then(response => {
        if (response.status === 401) {
            window.location.href = '/login';
            throw new Error('Unauthorized');
        }
        return response.json();
    })
    .then(data => {
        if(statusEl) statusEl.style.display = 'none';
        
        if (data.error) {
            alert('Error: ' + data.error);
            return;
        }

        if(contentEl) {
            contentEl.style.opacity = '1';
            contentEl.style.pointerEvents = 'auto';
        }

        // Update data hoga..
        const totalStat = document.getElementById('stat-scanned');
        if(totalStat) totalStat.innerText = data.total_companies || data.results.length;

        // Ensure we gracefully handle potentially missing `fraud_detected` from generic APIs
        let highRiskCount = 0;
        let mediumRiskCount = 0;
        let normalCount = 0;
        
        data.results.forEach(r => {
            if(r.Risk === 'High Risk') highRiskCount++;
            else if (r.Risk === 'Normal') normalCount++;
            else mediumRiskCount++;
        });

        const anomalyStat = document.getElementById('stat-anomalies');
        if(anomalyStat) anomalyStat.innerText = data.fraud_detected || highRiskCount;

        // Update Table
        updateTable(data.results);


        // Update Real Chart.js Charts
        if (data.chart_data) {
            updateCharts(data.chart_data);
        }
    })
    .catch(error => {
        if(statusEl) statusEl.style.display = 'none';
        console.error('Error:', error);
    });
}

function updateTable(results) {
    const tbody = document.getElementById('table-body');
    if(!tbody) return;
    tbody.innerHTML = '';

    results.forEach(row => {
        const tr = document.createElement('tr');
        
        // Determine badge style
        let badgeClass = 'medium';
        let icon = '<i class="fa-solid fa-triangle-exclamation text-orange"></i>';
        
        if (row.Risk === 'High Risk') {
            badgeClass = 'high';
            icon = '<i class="fa-solid fa-radiation text-red"></i>';
            tr.classList.add('new-row'); // Add subtle highlight
        } else if (row.Risk === 'Normal') {
            badgeClass = 'normal';
            icon = '<i class="fa-solid fa-check text-green"></i>';
            // Custom inline style for normal badge
            tr.innerHTML = `
                <td><a href="#" class="gstin-link">${row.GSTIN}</a></td>
                <td>${row.Company}</td>
                <td>${formatCurrency(row.Sales)}</td>
                <td>${formatCurrency(row.ITC)}</td>
                <td>${formatCurrency(row.Refund)}</td>
                <td>
                    <span style="padding: 4px 10px; border-radius: 20px; font-size: 12px; font-weight: 600; background: rgba(16, 185, 129, 0.2); color: #6ee7b7; border: 1px solid rgba(16, 185, 129, 0.3);">
                        ${icon} Normal
                    </span>
                </td>
            `;
            tbody.appendChild(tr);
            return;
        }

        tr.innerHTML = `
            <td><a href="#" class="gstin-link">${row.GSTIN}</a></td>
            <td>${row.Company}</td>
            <td>${formatCurrency(row.Sales)}</td>
            <td>${formatCurrency(row.ITC)}</td>
            <td>${formatCurrency(row.Refund)}</td>
            <td>
                <span class="risk-badge ${badgeClass}">
                    ${icon} ${row.Risk}
                </span>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function updateCharts(chartData) {
    const commonOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                labels: { color: '#e2e8f0' }
            }
        }
    };

    // --- Pie Chart ---
    const pieCanvas = document.getElementById('pieChart');
    if(pieCanvas) {
        const pieCtx = pieCanvas.getContext('2d');
        if (pieChartInstance) pieChartInstance.destroy();

        pieChartInstance = new Chart(pieCtx, {
            type: 'pie',
        data: {
                labels: chartData.labels,
                datasets: [{
                    data: chartData.data,
                    backgroundColor: [
                        '#10b981', // Normal - Green
                        '#f59e0b', // Suspicious - Orange
                        '#ef4444'  // High Risk - Red
                    ],
                    borderColor: '#0f172a',
                    borderWidth: 2
                }]
            },
            options: commonOptions
        });
    }

    // ---: Bar Chart Dikhega :---
    const barCanvas = document.getElementById('barChart');
    if(barCanvas) {
        const barCtx = barCanvas.getContext('2d');
        if (barChartInstance) barChartInstance.destroy();

        barChartInstance = new Chart(barCtx, {
            type: 'bar',
            data: {
                labels: chartData.labels,
                datasets: [{
                    label: 'Number of Companies',
                    data: chartData.data,
                    backgroundColor: [
                        'rgba(16, 185, 129, 0.6)',
                        'rgba(245, 158, 11, 0.6)',
                        'rgba(239, 68, 68, 0.6)'
                    ],
                    borderColor: [
                        '#10b981',
                        '#f59e0b',
                        '#ef4444'
                    ],
                    borderWidth: 1
                }]
            },
            options: {
                ...commonOptions,
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: { color: 'rgba(255, 255, 255, 0.1)' },
                        ticks: { color: '#94a3b8', stepSize: 1 }
                    },
                    x: {
                        grid: { display: false },
                        ticks: { color: '#94a3b8' }
                    }
                }
            }
        });
    }
}
