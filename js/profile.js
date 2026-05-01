// js/profile.js
// Player profile UI management

class ProfileUI {
    constructor(playerProfile) {
        this.player = playerProfile;
        this.profileDiv = document.createElement('div');
        this.profileDiv.className = 'profile-panel';
        this.profileDiv.innerHTML = `
            <h3>Player Profile</h3>
            <div id="player-name">Name: <span>${this.player.name}</span></div>
            <div id="player-rating">ELO: <span>${this.player.rating}</span> ${this.player.isProvisional() ? '(Provisional)' : ''}</div>
            <canvas id="rating-history-canvas" width="220" height="100"></canvas>
            <div id="profile-controls">
                <input type="text" id="name-input" placeholder="Enter Name" maxlength="16" />
                <button id="save-name-btn">Save Name</button>
            </div>
        `;
        this.ratingCanvas = this.profileDiv.querySelector('#rating-history-canvas');
        this.saveBtn = this.profileDiv.querySelector('#save-name-btn');
        this.nameInput = this.profileDiv.querySelector('#name-input');
        this.nameDiv = this.profileDiv.querySelector('#player-name span');
        this.ratingDiv = this.profileDiv.querySelector('#player-rating span');
        this.saveBtn.addEventListener('click', () => {
            const n = this.nameInput.value.trim().substring(0, 16);
            if (n) {
                this.player.name = n;
                this.nameDiv.textContent = n;
                localStorage.setItem('tetrisPlayerName', n);
            }
        });
    }

    render(parent) {
        parent.appendChild(this.profileDiv);
        this.drawRatingHistory();
    }

    update() {
        this.ratingDiv.textContent = this.player.rating;
        this.profileDiv.querySelector('#player-rating').innerHTML = `ELO: <span>${this.player.rating}</span> ${this.player.isProvisional() ? '(Provisional)' : ''}`;
        this.drawRatingHistory();
    }

    drawRatingHistory() {
        const ctx = this.ratingCanvas.getContext('2d');
        ctx.clearRect(0, 0, this.ratingCanvas.width, this.ratingCanvas.height);
        const arr = this.player.ratingHistory;
        if (arr.length < 2) return;
        ctx.strokeStyle = '#00ffcc';
        ctx.lineWidth = 2;
        ctx.beginPath();
        // Y range 1400-1700
        const minY = Math.max(1400, Math.min(...arr) - 20);
        const maxY = Math.max(...arr) + 20;
        const stepX = this.ratingCanvas.width / (arr.length - 1);
        for (let i = 0; i < arr.length; i++) {
            let x = i * stepX;
            let y = this.ratingCanvas.height - ((arr[i] - minY) / (maxY - minY)) * this.ratingCanvas.height;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.stroke();
        // Plot dots
        ctx.fillStyle = '#ffd700';
        for (let i = 0; i < arr.length; i++) {
            let x = i * stepX;
            let y = this.ratingCanvas.height - ((arr[i] - minY) / (maxY - minY)) * this.ratingCanvas.height;
            ctx.beginPath();
            ctx.arc(x, y, 3, 0, 2 * Math.PI);
            ctx.fill();
        }
        // Y axis labels
        ctx.fillStyle = '#fff';
        ctx.font = '12px Arial';
        ctx.textAlign = 'left';
        ctx.fillText('1400', 2, this.ratingCanvas.height - 2);
        ctx.textAlign = 'right';
        ctx.fillText(maxY.toString(), this.ratingCanvas.width - 2, 16);
    }
}

window.ProfileUI = ProfileUI;
