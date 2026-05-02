// main.ts
let game: any;
let ai: any;
let renderer: any;
let gameLoop: any;
let aiLoop: any;
let garbageTestInterval: any = null;
let player: any = null;
let allPlayers: any[] = [];
let queue: any = null;
let leaderboard: any = null;
let tournament: any = null;

if (typeof window !== 'undefined') {
    (window as any).Matchmaking = (window as any).Matchmaking || {};
}
if (typeof global !== 'undefined' && !(global as any).window) {
    (global as any).Matchmaking = (global as any).Matchmaking || {};
}

function Player(this: any, id: string, name: string) {
    this.id = id;
    this.name = name;
    this.rating = 1500;
    this.isProvisional = true;
    this.gamesPlayed = 0;
    this.ratingHistory = [{rating: 1500}];
    this.matchHistory = [];
}
Player.prototype.updateRating = function(opponentElo: number, result: number) {
    var prev = this.rating;
    this.rating = (window as any).Matchmaking.calculateElo(this.rating, opponentElo, result, this.gamesPlayed);
    this.gamesPlayed++;
    this.isProvisional = this.gamesPlayed < 10;
    this.ratingHistory.push({rating: this.rating});
};
Player.prototype.addMatch = function(match: any) {
    this.matchHistory.push(match);
};
Player.prototype.displayProfile = function() {
    if (typeof document === 'undefined') return;
    let pf = document.getElementById('player-profile');
    if (!pf) {
        pf = document.createElement('div');
        pf.id = 'player-profile';
        pf.className = 'player-profile';
        document.body.insertBefore(pf, document.body.firstChild);
    }
    let hist = this.ratingHistory.map(function(entry: any,i: number){
        return [i, entry.rating];
    });
    let svg = '';
    if (hist.length > 1) {
        let w = 200, h = 80, minR = Math.min(...hist.map((r:any)=>r[1])), maxR = Math.max(...hist.map((r:any)=>r[1]));
        minR = Math.min(minR, 1400); maxR = Math.max(maxR, 1600);
        let pts = hist.map(function(r: any,i: number){
            let x = Math.round(i / (hist.length-1) * (w-8)) + 4;
            let y = Math.round(h-4 - (r[1]-minR)/(maxR-minR)*(h-8)) + 4;
            return x+','+y;
        }).join(' ');
        svg = '<svg width="'+w+'" height="'+h+'" style="vertical-align:middle;display:block;margin:auto"><polyline fill="none" stroke="#02f" stroke-width="2" points="'+pts+'" /><circle r="3" cx="'+(Math.round((hist.length-1)/(hist.length-1)*(w-8))+4)+'" cy="'+(Math.round(h-4 - (hist[hist.length-1][1]-minR)/(maxR-minR)*(h-8))+4)+'" fill="#4fc3f7" /></svg>';
    }
    pf.innerHTML =
        '<h3>Profile</h3>' +
        '<b>'+this.name+'</b><br>' +
        'ELO: <span id="player-rating">'+this.rating+'</span>' + (this.isProvisional ? ' <span style="color:#ffd700;font-size:0.9em" title="Provisional">(P)</span>': '') + '<br>' +
        'Games: '+this.gamesPlayed + '<br>' +
        svg + '<div style="margin-top:8px;color:#aaa;font-size:0.9em">ELO rating history</div>';
}

function Leaderboard(this: any) {
    this.players = [];
}
Leaderboard.prototype.setPlayers = function(players: any[]) {
    this.players = players;
};
Leaderboard.prototype.getSorted = function() {
    return this.players.slice().sort(function(a: any,b: any){
        return b.rating - a.rating;
    });
};
