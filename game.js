const TERRAINS = [
    { type: 'wood', color: '#2d6a4f', label: 'Forêt', commodity: 'paper' },
    { type: 'brick', color: '#bc4749', label: 'Colline', commodity: null },
    { type: 'sheep', color: '#8ac926', label: 'Pré', commodity: 'cloth' },
    { type: 'wheat', color: '#ffca3a', label: 'Champs', commodity: null },
    { type: 'ore', color: '#6c757d', label: 'Montagne', commodity: 'coin' },
    { type: 'desert', color: '#e9c46a', label: 'Désert', commodity: null }
];

const PLAYER_COLORS = ['#e63946', '#1d3557', '#f4a261', '#2a9d8f'];
const SVG_NS = 'http://w3.org';

class ColonistKnightsGame {
    constructor() {
        this.players = [];
        this.currentTurn = 0;
        this.vpTarget = 13;
        this.barbarianPos = 0;
        this.hexes = [];
        this.vertices = [];
        this.edges = [];
        this.buildMode = null;
        this.diceRolled = false;
        this.setupPhase = true;
        this.setupStep = 0;
    }

    init(playerCount, vpTarget, aiDiff) {
        this.vpTarget = parseInt(vpTarget, 10);
        this.aiDifficulty = aiDiff;
        this.players = [];
        this.currentTurn = 0;
        this.barbarianPos = 0;
        this.setupPhase = true;
        this.setupStep = 0;
        this.diceRolled = false;

        for (let i = 0; i < playerCount; i++) {
            this.players.push({
                id: i,
                name: i === 0 ? 'Vous' : `Bot ${i}`,
                isAI: i !== 0,
                color: PLAYER_COLORS[i],
                vp: 0,
                resources: { wood: 2, brick: 2, sheep: 2, wheat: 2, ore: 2 },
                commodities: { cloth: 0, coin: 0, paper: 0 },
                improvements: { trade: 0, politics: 0, science: 0 },
                knights: [],
                longestRoad: false,
                defenderPoints: 0
            });
        }

        this.generateBoard();
        this.renderBoard();
        this.updateUI();
        this.log("Bienvenue dans Villes & Chevaliers ! Phase de placement : cliquez sur une intersection pour poser votre 1ère colonie.");
        this.buildMode = 'settlement';
    }

    generateBoard() {
        const rows =;
        const terrainPool = [
            'wood', 'wood', 'wood', 'wood',
            'sheep', 'sheep', 'sheep', 'sheep',
            'wheat', 'wheat', 'wheat', 'wheat',
            'brick', 'brick', 'brick',
            'ore', 'ore', 'ore',
            'desert'
        ].sort(() => Math.random() - 0.5);

        const tokens =;
        let tokenIdx = 0;
        let hexIdx = 0;
        const size = 52;
        const w = Math.sqrt(3) * size;
        const h = 2 * size;

        this.hexes = [];
        const vertexMap = new Map();
        const edgeMap = new Map();

        rows.forEach((cols, r) => {
            const y = 120 + r * (h * 0.75);
            const startX = 400 - ((cols - 1) * w) / 2;

            for (let c = 0; c < cols; c++) {
                const x = startX + c * w;
                const tType = terrainPool[hexIdx++];
                const tInfo = TERRAINS.find(t => t.type === tType);
                const number = tType === 'desert' ? null : tokens[tokenIdx++];

                const hexVertices = [];
                for (let i = 0; i < 6; i++) {
                    const angle = (Math.PI / 180) * (60 * i - 30);
                    const vx = Math.round(x + size * Math.cos(angle));
                    const vy = Math.round(y + size * Math.sin(angle));
                    const vKey = `${vx},${vy}`;

                    if (!vertexMap.has(vKey)) {
                        vertexMap.set(vKey, {
                            id: vertexMap.size,
                            x: vx,
                            y: vy,
                            building: null,
                            knight: null
                        });
                    }
                    hexVertices.push(vertexMap.get(vKey));
                }

                for (let i = 0; i < 6; i++) {
                    const v1 = hexVertices[i];
                    const v2 = hexVertices[(i + 1) % 6];
                    const eKey = v1.id < v2.id ? `${v1.id}-${v2.id}` : `${v2.id}-${v1.id}`;
                    if (!edgeMap.has(eKey)) {
                        edgeMap.set(eKey, { id: edgeMap.size, v1, v2, owner: null });
                    }
                }

                this.hexes.push({
                    x,
                    y,
                    size,
                    terrain: tInfo,
                    number,
                    robber: tType === 'desert',
                    vertices: hexVertices
                });
            }
        });

        this.vertices = Array.from(vertexMap.values());
        this.edges = Array.from(edgeMap.values());
    }

    renderBoard() {
        const svg = document.getElementById('hex-board');
        svg.innerHTML = '';

        // 1. Tuiles Hexagones
        this.hexes.forEach(hex => {
            const pts = hex.vertices.map(v => `${v.x},${v.y}`).join(' ');
            const poly = document.createElementNS(SVG_NS, 'polygon');
            poly.setAttribute('points', pts);
            poly.setAttribute('fill', hex.terrain.color);
            poly.setAttribute('class', 'hex-tile');
            svg.appendChild(poly);

            if (hex.number) {
                const circle = document.createElementNS(SVG_NS, 'circle');
                circle.setAttribute('cx', hex.x);
                circle.setAttribute('cy', hex.y);
                circle.setAttribute('r', 16);
                circle.setAttribute('fill', '#f8f9fa');
                svg.appendChild(circle);

                const text = document.createElementNS(SVG_NS, 'text');
                text.setAttribute('x', hex.x);
                text.setAttribute('y', hex.y + 5);
                text.setAttribute('text-anchor', 'middle');
                text.setAttribute('font-weight', 'bold');
                text.setAttribute('fill', (hex.number === 6 || hex.number === 8) ? '#d62828' : '#212529');
                text.textContent = hex.number;
                svg.appendChild(text);
            }
        });

        // 2. Arêtes (Routes)
        this.edges.forEach(edge => {
            const line = document.createElementNS(SVG_NS, 'line');
            line.setAttribute('x1', edge.v1.x);
            line.setAttribute('y1', edge.v1.y);
            line.setAttribute('x2', edge.v2.x);
            line.setAttribute('y2', edge.v2.y);
            if (edge.owner !== null) {
                line.setAttribute('stroke', this.players[edge.owner].color);
                line.setAttribute('stroke-width', 7);
            } else {
                line.setAttribute('class', 'edge-spot');
                line.onclick = () => this.handleEdgeClick(edge);
            }
            svg.appendChild(line);
        });

        // 3. Sommets (Colonies, Villes, Chevaliers)
        this.vertices.forEach(v => {
            if (v.building) {
                const pColor = this.players[v.building.owner].color;
                if (v.building.wall) {
                    const wall = document.createElementNS(SVG_NS, 'rect');
                    wall.setAttribute('x', v.x - 13);
                    wall.setAttribute('y', v.y - 13);
                    wall.setAttribute('width', 26);
                    wall.setAttribute('height', 26);
                    wall.setAttribute('fill', 'none');
                    wall.setAttribute('stroke', '#fff');
                    wall.setAttribute('stroke-width', 3);
                    svg.appendChild(wall);
                }
                const rect = document.createElementNS(SVG_NS, 'rect');
                const sz = v.building.type === 'city' ? 20 : 14;
                rect.setAttribute('x', v.x - sz / 2);
                rect.setAttribute('y', v.y - sz / 2);
                rect.setAttribute('width', sz);
                rect.setAttribute('height', sz);
                rect.setAttribute('fill', pColor);
                rect.setAttribute('stroke', '#fff');
                rect.setAttribute('stroke-width', 2);
                rect.onclick = () => this.handleVertexClick(v);
                svg.appendChild(rect);
            } else if (v.knight) {
                const pColor = this.players[v.knight.owner].color;
                const circle = document.createElementNS(SVG_NS, 'circle');
                circle.setAttribute('cx', v.x);
                circle.setAttribute('cy', v.y);
                circle.setAttribute('r', 12);
                circle.setAttribute('fill', pColor);
                circle.setAttribute('stroke', v.knight.active ? '#ffd166' : '#333');
                circle.setAttribute('stroke-width', v.knight.active ? 4 : 2);
                circle.onclick = () => this.handleVertexClick(v);
                svg.appendChild(circle);

                const txt = document.createElementNS(SVG_NS, 'text');
                txt.setAttribute('x', v.x);
                txt.setAttribute('y', v.y + 4);
                txt.setAttribute('text-anchor', 'middle');
                txt.setAttribute('fill', 'white');
                txt.setAttribute('font-size', '11px');
                txt.setAttribute('font-weight', 'bold');
                txt.textContent = `⚔️${v.knight.level}`;
                svg.appendChild(txt);
            } else {
                const dot = document.createElementNS(SVG_NS, 'circle');
                dot.setAttribute('cx', v.x);
                dot.setAttribute('cy', v.y);
                dot.setAttribute('r', 6);
                dot.setAttribute('class', 'vertex-spot');
                dot.onclick = () => this.handleVertexClick(v);
                svg.appendChild(dot);
            }
        });
    }

    handleVertexClick(v) {
        const p = this.players[this.currentTurn];
        if (p.isAI) return;

        if (this.setupPhase) {
