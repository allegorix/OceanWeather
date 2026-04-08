// Constants
const ALERTS = {
    SAFE: {
        title: 'Conditions Optimal',
        desc: 'No severe weather detected in this region.',
        icon: 'ph-check-circle',
        stateClass: 'safe'
    },
    DANGER: {
        title: 'METEOROLOGICAL WARNING',
        desc: 'Hazardous wind conditions detected. Proceed with caution.',
        icon: 'ph-warning-octagon',
        stateClass: 'danger'
    }
};

const DANGER_WIND_THRESHOLD = 8.0; // m/s

// DOM Elements
const dataContainer = document.getElementById('data-container');
const loadingIndicator = document.getElementById('loading');
const instructions = document.querySelector('.instructions');
const coordsDisplay = document.getElementById('coords-display');
const windSpeedDisplay = document.getElementById('wind-speed');
const tempDisplay = document.getElementById('temperature');
const alertBox = document.getElementById('alert-box');
const alertIcon = document.getElementById('alert-icon-state');
const alertTitle = document.getElementById('alert-title');
const alertDesc = document.getElementById('alert-desc');
const globalAlert = document.getElementById('global-alert');
const dismissAlertBtn = document.getElementById('dismiss-alert');

// 1. Initialize Map (Coordinates for Arabian Sea)
const map = L.map('map', {
    zoomControl: false // Custom position if needed
}).setView([15.0, 65.0], 5);

// Add Zoom Control to bottom right
L.control.zoom({
    position: 'bottomright'
}).addTo(map);

// Add Dark Theme Tile Layer (CartoDB Light inverted by CSS)
L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; OpenStreetMap &copy; CARTO',
    subdomains: 'abcd',
    maxZoom: 20,
    className: 'dark-tiles'
}).addTo(map);

// Keep track of the current marker
let currentMarker = null;

// 2. Fetch NASA Data
async function fetchNASAData(lat, lon) {
    // NASA POWER API often lags real-time by a couple of days. 
    // We will query data from exactly 5 days ago to reliably find hourly data based on standard delays.
    const dateObj = new Date();
    dateObj.setDate(dateObj.getDate() - 5);
    const dateStr = dateObj.toISOString().split('T')[0].replace(/-/g, '');

    const url = `https://power.larc.nasa.gov/api/temporal/hourly/point?parameters=WS10M,T2M&community=RE&longitude=${lon.toFixed(4)}&latitude=${lat.toFixed(4)}&start=${dateStr}&end=${dateStr}&format=JSON`;
    
    console.log(`[API] Fetching from NASA POWER... Date: ${dateStr}, Lat: ${lat}, Lon: ${lon}`);
    
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error('API Request Failed');
        const data = await response.json();
        
        // Extract the latest valid hourly data from the returned JSON
        // Structure: data.properties.parameter.WS10M["YYYYMMDDHH"]
        const wsData = data.properties.parameter.WS10M;
        const tempData = data.properties.parameter.T2M;
        
        // Find the last available hour
        const hoursList = Object.keys(wsData);
        const lastHour = hoursList[hoursList.length - 1]; // e.g., "YYYYMMDD23"
        
        const windSpeed = wsData[lastHour];
        const temperature = tempData[lastHour];
        
        if (windSpeed === -999.0) throw new Error("No valid wind data for location");
        
        return {
            windSpeed: windSpeed.toFixed(1),
            temperature: (temperature !== -999.0) ? temperature.toFixed(1) : '--'
        };
    } catch (error) {
        console.error("[API] Error fetching data:", error);
        return null;
    }
}

// 3. Update UI
function updateDashboard(lat, lon, data) {
    loadingIndicator.classList.add('hidden');
    
    if (!data) {
        alert("Failed to retrieve reliable weather data for this remote location.");
        return;
    }

    dataContainer.classList.remove('hidden');
    coordsDisplay.textContent = `Lat: ${lat.toFixed(4)}, Lon: ${lon.toFixed(4)}`;
    windSpeedDisplay.textContent = data.windSpeed;
    tempDisplay.textContent = data.temperature;

    const isDanger = parseFloat(data.windSpeed) > DANGER_WIND_THRESHOLD;

    // Reset Alert Box styling
    alertBox.classList.remove('safe', 'danger');
    alertIcon.className = 'ph-fill';
    
    if (isDanger) {
        alertBox.classList.add(ALERTS.DANGER.stateClass);
        alertIcon.classList.add(ALERTS.DANGER.icon);
        alertTitle.textContent = ALERTS.DANGER.title;
        alertDesc.textContent = ALERTS.DANGER.desc;
        
        // Trigger global overlay for mocked SMS/Email alert scenario
        console.warn(`[ALERT ENGINE] High winds detected (${data.windSpeed} m/s) at [${lat.toFixed(2)}, ${lon.toFixed(2)}]. Dispatching simulated notifications to registered vessels.`);
        globalAlert.classList.remove('hidden');
    } else {
        alertBox.classList.add(ALERTS.SAFE.stateClass);
        alertIcon.classList.add(ALERTS.SAFE.icon);
        alertTitle.textContent = ALERTS.SAFE.title;
        alertDesc.textContent = ALERTS.SAFE.desc;
        console.log(`[ALERT ENGINE] Safe conditions at [${lat.toFixed(2)}, ${lon.toFixed(2)}].`);
    }
}

// 4. Map Click Handler
map.on('click', async (e) => {
    const lat = e.latlng.lat;
    const lon = e.latlng.lng;
    
    // Add or move marker
    if (currentMarker) {
        currentMarker.setLatLng([lat, lon]);
    } else {
        // Create custom pure CSS pulsing marker using divIcon
        const pulseIcon = L.divIcon({
            className: 'custom-div-icon',
            html: "<div style='width:16px;height:16px;background-color:#00F0FF;border-radius:50%;box-shadow:0 0 15px #00F0FF; border: 2px solid white;'></div>",
            iconSize: [20, 20],
            iconAnchor: [10, 10]
        });
        currentMarker = L.marker([lat, lon], {icon: pulseIcon}).addTo(map);
    }
    
    // UI State management
    instructions.style.display = 'none';
    dataContainer.classList.add('hidden');
    loadingIndicator.classList.remove('hidden');

    // Fetch and Process
    const weatherData = await fetchNASAData(lat, lon);
    updateDashboard(lat, lon, weatherData);
});

// Dismiss Global Alert
dismissAlertBtn.addEventListener('click', () => {
    globalAlert.classList.add('hidden');
});

// --- Ambient Particle Simulation ---
const canvas = document.getElementById('particles-canvas');
const ctx = canvas.getContext('2d');
let particlesArray;

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
resizeCanvas();
window.addEventListener('resize', () => {
    resizeCanvas();
    initParticles();
});

class Particle {
    constructor() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.size = Math.random() * 2 + 0.5;
        this.speedX = Math.random() * 0.5 - 0.25;
        this.speedY = Math.random() * 0.5 - 0.25;
        this.color = `rgba(0, 240, 255, ${Math.random() * 0.5 + 0.1})`;
    }
    update() {
        this.x += this.speedX;
        this.y += this.speedY;

        // Bounce horizontally
        if (this.x < 0) { this.x = 0; this.speedX *= -1; }
        else if (this.x > canvas.width) { this.x = canvas.width; this.speedX *= -1; }
        
        // Bounce vertically
        if (this.y < 0) { this.y = 0; this.speedY *= -1; }
        else if (this.y > canvas.height) { this.y = canvas.height; this.speedY *= -1; }
    }
    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.fill();
    }
}

function initParticles() {
    particlesArray = [];
    const numberOfParticles = Math.floor((canvas.width * canvas.height) / 15000); 
    for (let i = 0; i < numberOfParticles; i++) {
        particlesArray.push(new Particle());
    }
}

function animateParticles() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < particlesArray.length; i++) {
        particlesArray[i].update();
        particlesArray[i].draw();
        
        // Draw connecting lines between close particles
        for (let j = i; j < particlesArray.length; j++) {
            const dx = particlesArray[i].x - particlesArray[j].x;
            const dy = particlesArray[i].y - particlesArray[j].y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (distance < 120) {
                ctx.beginPath();
                ctx.strokeStyle = `rgba(0, 240, 255, ${0.15 - distance / 800})`;
                ctx.lineWidth = 0.5;
                ctx.moveTo(particlesArray[i].x, particlesArray[i].y);
                ctx.lineTo(particlesArray[j].x, particlesArray[j].y);
                ctx.stroke();
            }
        }
    }
    requestAnimationFrame(animateParticles);
}

initParticles();
animateParticles();
// --- End Ambient Particle Simulation ---
