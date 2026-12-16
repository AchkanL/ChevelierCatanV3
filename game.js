const TERRAINS = [
    { type: 'wood', color: '#27ae60', label: 'Forêt', commodity: 'paper' },
    { type: 'brick', color: '#c0392b', label: 'Colline', commodity: null },
    { type: 'sheep', color: '#8bc34a', label: 'Pré', commodity: 'cloth' },
    { type: 'wheat', color: '#f1c40f', label: 'Champs', commodity: null },
    { type: 'ore', color: '#7f8c8d', label: 'Montagne', commodity: 'coin' },
    { type: 'desert', color: '#e6c88a', label: 'Désert', commodity: null }
];

const PLAYER_COLORS = ['#e74c3c', '#2980b9', '#f39c12', '#16a085'];
const SVG_NS = 'http://www.w3.org/2000/svg';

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
                // Chaque joueur possède son propre inventaire individuel
                resources: { wood: 2, brick: 2, sheep: 2, wheat: 2, ore: 2 },
                commodities: { cloth: 0, coin: 0, paper: 0 },
                improvements: { trade: 0, politics: 0, science: 0 },
                knights: []
            });
        }

        this.generateBoard();
        this.renderBoard();
        this.setBuildMode('settlement');
        this.updateUI();
        this.log("Phase de placement : cliquez sur une intersection pour poser votre 1ère Colonie.");
    }

    generateBoard() {
        const rows = [3, 4, 5, 4, 3];
        const terrainPool = [
            'wood', 'wood', 'wood', 'wood',
            'sheep', 'sheep', 'sheep', 'sheep',
            'wheat', 'wheat', 'wheat', 'wheat',
            'brick', 'brick', 'brick',
            'ore', 'ore', 'ore',
            'desert'
        ].sort(() => Math.random() - 0.5);

        const tokens = [5, 2, 6, 3, 8, 10, 9, 12, 11, 4, 8, 10, 9, 4, 5, 6, 3, 11];
        let tokenIdx = 0;
        let hexIdx = 0;
        const size = 54;
        const w = Math.sqrt(3) * size;
        const h = 2 * size;

        this.hexes = [];
        const vertexMap = new Map();
        const edgeMap = new Map();

        rows.forEach((cols, r) => {
            const y = 115 + r * (h * 0.75);
            const startX = 410 - ((cols - 1) * w) / 2;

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
                    x, y, size, terrain: tInfo, number,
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

        // 1. Tuiles hexagonales avec bordure sable style Colonist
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
                circle.setAttribute('r', 17);
                circle.setAttribute('fill', '#fdfbf7');
                circle.setAttribute('stroke', '#d8cfc0');
                circle.setAttribute('stroke-width', 2);
                svg.appendChild(circle);

                const text = document.createElementNS(SVG_NS, 'text');
                text.setAttribute('x', hex.x);
                text.setAttribute('y', hex.y + 5);
                text.setAttribute('text-anchor', 'middle');
                text.setAttribute('font-weight', '900');
                text.setAttribute('font-size', '14px');
                text.setAttribute('fill', (hex.number === 6 || hex.number === 8) ? '#c0392b' : '#2c3e50');
                text.textContent = hex.number;
                svg.appendChild(text);
            } else {
                const robber = document.createElementNS(SVG_NS, 'text');
                robber.setAttribute('x', hex.x);
                robber.setAttribute('y', hex.y + 7);
                robber.setAttribute('text-anchor', 'middle');
                robber.setAttribute('font-size', '22px');
                robber.textContent = '🦹';
                svg.appendChild(robber);
            }
        });

        // 2. Routes
        this.edges.forEach(edge => {
            const line = document.createElementNS(SVG_NS, 'line');
            line.setAttribute('x1', edge.v1.x);
            line.setAttribute('y1', edge.v1.y);
            line.setAttribute('x2', edge.v2.x);
            line.setAttribute('y2', edge.v2.y);
            if (edge.owner !== null) {
                line.setAttribute('stroke', this.players[edge.owner].color);
                line.setAttribute('stroke-width', 8);
                line.setAttribute('stroke-linecap', 'round');
            } else if (this.buildMode === 'road') {
                line.setAttribute('class', 'edge-spot');
                line.onclick = () => this.handleEdgeClick(edge);
            }
            svg.appendChild(line);
        });

        // 3. Intersections (Colonies, Villes, Chevaliers)
        this.vertices.forEach(v => {
            if (v.building) {
                const pColor = this.players[v.building.owner].color;
                if (v.building.wall) {
                    const wall = document.createElementNS(SVG_NS, 'rect');
                    wall.setAttribute('x', v.x - 15);
                    wall.setAttribute('y', v.y - 15);
                    wall.setAttribute('width', 30);
                    wall.setAttribute('height', 30);
                    wall.setAttribute('rx', 4);
                    wall.setAttribute('fill', 'none');
                    wall.setAttribute('stroke', '#ffffff');
                    wall.setAttribute('stroke-width', 3);
                    svg.appendChild(wall);
                }

                if (v.building.type === 'settlement') {
                    // Dessin d'une petite maison style Colonist
                    const house = document.createElementNS(SVG_NS, 'polygon');
                    const pts = `${v.x},${v.y-11} ${v.x+10},${v.y-2} ${v.x+10},${v.y+10} ${v.x-10},${v.y+10} ${v.x-10},${v.y-2}`;
                    house.setAttribute('points', pts);
                    house.setAttribute('fill', pColor);
                    house.setAttribute('stroke', '#ffffff');
                    house.setAttribute('stroke-width', 2);
                    house.style.cursor = 'pointer';
                    house.onclick = () => this.handleVertexClick(v);
                    svg.appendChild(house);
                } else {
                    // Dessin d'une ville (double bâtiment)
                    const city = document.createElementNS(SVG_NS, 'polygon');
                    const pts = `${v.x-12},${v.y+11} ${v.x-12},${v.y-4} ${v.x-4},${v.y-12} ${v.x+4},${v.y-4} ${v.x+12},${v.y-4} ${v.x+12},${v.y+11}`;
                    city.setAttribute('points', pts);
                    city.setAttribute('fill', pColor);
                    city.setAttribute('stroke', '#ffffff');
                    city.setAttribute('stroke-width', 2.5);
                    city.style.cursor = 'pointer';
                    city.onclick = () => this.handleVertexClick(v);
                    svg.appendChild(city);
                }
            } else if (v.knight) {
                const pColor = this.players[v.knight.owner].color;
                const g = document.createElementNS(SVG_NS, 'g');
                g.setAttribute('class', 'knight-piece');
                g.onclick = () => this.handleVertexClick(v);

                // Halo doré bien visible si le chevalier est ACTIF
                if (v.knight.active) {
                    const halo = document.createElementNS(SVG_NS, 'circle');
                    halo.setAttribute('cx', v.x);
                    halo.setAttribute('cy', v.y);
                    halo.setAttribute('r', 17);
                    halo.setAttribute('fill', 'rgba(241, 196, 15, 0.45)');
                    halo.setAttribute('stroke', '#f1c40f');
                    halo.setAttribute('stroke-width', 2);
                    g.appendChild(halo);
                }

                const circle = document.createElementNS(SVG_NS, 'circle');
                circle.setAttribute('cx', v.x);
                circle.setAttribute('cy', v.y);
                circle.setAttribute('r', 13);
                circle.setAttribute('fill', pColor);
                circle.setAttribute('stroke', v.knight.active ? '#f1c40f' : '#2c3e50');
                circle.setAttribute('stroke-width', v.knight.active ? 3 : 2);
                circle.setAttribute('opacity', v.knight.active ? '1' : '0.75');
                g.appendChild(circle);

                const txt = document.createElementNS(SVG_NS, 'text');
                txt.setAttribute('x', v.x);
                txt.setAttribute('y', v.y + 4);
                txt.setAttribute('text-anchor', 'middle');
                txt.setAttribute('fill', 'white');
                txt.setAttribute('font-size', '11px');
                txt.setAttribute('font-weight', '900');
                txt.textContent = `⚔️${v.knight.level}`;
                g.appendChild(txt);

                // Badge "Zzz" si inactif pour indiquer qu'il faut l'activer avec 1 Blé
                if (!v.knight.active) {
                    const sleep = document.createElementNS(SVG_NS, 'text');
                    sleep.setAttribute('x', v.x + 11);
                    sleep.setAttribute('y', v.y - 9);
                    sleep.setAttribute('font-size', '10px');
                    sleep.textContent = '💤';
                    g.appendChild(sleep);
                }

                svg.appendChild(g);
            } else if (['settlement', 'knight'].includes(this.buildMode)) {
                const dot = document.createElementNS(SVG_NS, 'circle');
                dot.setAttribute('cx', v.x);
                dot.setAttribute('cy', v.y);
                dot.setAttribute('r', 7);
                dot.setAttribute('class', 'vertex-spot');
                dot.onclick = () => this.handleVertexClick(v);
                svg.appendChild(dot);
            }
        });
    }

    handleVertexClick(v) {
        const p = this.players[this.currentTurn];
        if (p.isAI) return;

        // Phase de placement initial
        if (this.setupPhase) {
            if (this.buildMode === 'settlement' && !v.building) {
                v.building = { type: this.setupStep === 1 ? 'city' : 'settlement', owner: p.id, wall: false };
                p.vp += (this.setupStep === 1 ? 2 : 1);
                this.setBuildMode('road');
                this.log(`Vous avez posé votre ${this.setupStep === 1 ? 'Ville' : 'Colonie'}. Placez une route adjacente.`);
                this.renderBoard();
                this.updateUI();
            }
            return;
        }

        if (!this.diceRolled) return this.log("⚠️ Lancez d'abord les dés avant d'agir !");

        // Raccourci intuitif : cliquer sur un de ses propres chevaliers inactifs propose/effectue l'activation
        if (!this.buildMode && v.knight && v.knight.owner === p.id && !v.knight.active) {
            if (this.pay(p, { wheat: 1 })) {
                v.knight.active = true;
                this.log("⚡ Chevalier activé grâce à 1 Blé ! Il défendra l'île.");
                this.renderBoard();
                this.updateUI();
            }
            return;
        }

        if (this.buildMode === 'settlement') {
            if (v.building || v.knight) return this.log("Emplacement déjà occupé.");
            if (!this.pay(p, { wood: 1, brick: 1, sheep: 1, wheat: 1 })) return;
            v.building = { type: 'settlement', owner: p.id, wall: false };
            p.vp += 1;
            this.log("🏠 Colonie construite (+1 PV).");
        } else if (this.buildMode === 'city') {
            if (!v.building || v.building.owner !== p.id || v.building.type !== 'settlement') return this.log("Cliquez sur une de vos Colonies.");
            if (!this.pay(p, { wheat: 2, ore: 3 })) return;
            v.building.type = 'city';
            p.vp += 1;
            this.log("🏙️ Colonie améliorée en Ville (+1 PV) !");
        } else if (this.buildMode === 'wall') {
            if (!v.building || v.building.owner !== p.id || v.building.type !== 'city' || v.building.wall) return this.log("Cliquez sur une de vos Villes sans rempart.");
            if (!this.pay(p, { brick: 2 })) return;
            v.building.wall = true;
            this.log("🧱 Rempart construit sous votre ville.");
        } else if (this.buildMode === 'knight') {
            if (v.building || v.knight) return this.log("Emplacement occupé.");
            if (!this.pay(p, { sheep: 1, ore: 1 })) return;
            const k = { level: 1, active: false, owner: p.id };
            v.knight = k;
            p.knights.push(k);
            this.log("⚔️ Chevalier recruté (inactif 💤). Cliquez dessus ou sur 'Activer' (1 Blé) pour l'activer.");
        } else if (this.buildMode === 'activate') {
            if (!v.knight || v.knight.owner !== p.id) return this.log("Cliquez sur un de vos chevaliers.");
            if (v.knight.active) return this.log("Ce chevalier est déjà actif !");
            if (!this.pay(p, { wheat: 1 })) return;
            v.knight.active = true;
            this.log("⚡ Chevalier activé (1 Blé) ! Halo doré activé.");
        } else if (this.buildMode === 'promote') {
            if (!v.knight || v.knight.owner !== p.id || v.knight.level >= 3) return this.log("Sélectionnez un chevalier de niveau 1 ou 2.");
            if (v.knight.level === 2 && p.improvements.politics < 3) return this.log("⚠️ Requiert Politique Niveau 3 pour passer au niveau 3 !");
            if (!this.pay(p, { sheep: 1, ore: 1 })) return;
            v.knight.level += 1;
            this.log(`⬆️ Chevalier promu au niveau ${v.knight.level} !`);
        }

        this.setBuildMode(null);
        this.renderBoard();
        this.updateUI();
        this.checkWin();
    }

    handleEdgeClick(edge) {
        const p = this.players[this.currentTurn];
        if (p.isAI || edge.owner !== null) return;

        if (this.setupPhase && this.buildMode === 'road') {
            edge.owner = p.id;
            this.setBuildMode(null);
            this.advanceSetup();
            this.renderBoard();
            this.updateUI();
            return;
        }

        if (!this.diceRolled) return this.log("⚠️ Lancez d'abord les dés !");

        if (this.buildMode === 'road') {
            if (!this.pay(p, { wood: 1, brick: 1 })) return;
            edge.owner = p.id;
            this.setBuildMode(null);
            this.log("🛣️ Route construite.");
            this.renderBoard();
            this.updateUI();
        }
    }

    advanceSetup() {
        for (let i = 1; i < this.players.length; i++) {
            const bot = this.players[i];
            const freeV = this.vertices.filter(v => !v.building);
            const chosenV = freeV[Math.floor(Math.random() * freeV.length)];
            chosenV.building = { type: this.setupStep === 1 ? 'city' : 'settlement', owner: bot.id, wall: false };
            bot.vp += (this.setupStep === 1 ? 2 : 1);

            const adjEdge = this.edges.find(e => (e.v1 === chosenV || e.v2 === chosenV) && e.owner === null);
            if (adjEdge) adjEdge.owner = bot.id;
        }

        if (this.setupStep === 0) {
            this.setupStep = 1;
            this.setBuildMode('settlement');
            this.log("Tour 2 de placement : posez votre Ville de départ !");
        } else {
            this.setupPhase = false;
            this.setBuildMode(null);
            this.log("Placement terminé ! Cliquez sur 'Lancer' pour démarrer votre tour.");
        }
    }

    rollDice() {
        if (this.setupPhase || this.diceRolled) return;
        const red = Math.floor(Math.random() * 6) + 1;
        const yellow = Math.floor(Math.random() * 6) + 1;
        const events = ['🏴‍☠️', '🏴‍☠️', '🏴‍☠️', '💰', '👑', '🔬'];
        const eventDie = events[Math.floor(Math.random() * 6)];
        const sum = red + yellow;

        document.getElementById('die-red').textContent = red;
        document.getElementById('die-yellow').textContent = yellow;
        document.getElementById('die-event').textContent = eventDie;

        this.diceRolled = true;
        document.getElementById('roll-btn').disabled = true;
        document.getElementById('end-turn-btn').disabled = false;

        const roller = this.players[this.currentTurn];
        this.log(`🎲 ${roller.name} lance : ${sum} (Rouge: ${red}) | Événement : ${eventDie}`);

        if (eventDie === '🏴‍☠️') {
            this.barbarianPos++;
            this.log(`🏴‍☠️ Les barbares avancent (${this.barbarianPos}/7).`);
            if (this.barbarianPos >= 7) {
                this.resolveBarbarianAttack();
                this.barbarianPos = 0;
            }
        } else {
            this.resolveProgressDie(eventDie, red);
        }

        if (sum === 7) {
            this.log("🦹 Le Voleur s'active !");
        } else {
            this.produceResources(sum);
        }

        this.updateUI();
    }

    produceResources(roll) {
        this.hexes.forEach(hex => {
            if (hex.number === roll && !hex.robber) {
                hex.vertices.forEach(v => {
                    if (v.building) {
                        const owner = this.players[v.building.owner];
                        if (v.building.type === 'settlement') {
                            owner.resources[hex.terrain.type] += 1;
                        } else if (v.building.type === 'city') {
                            if (hex.terrain.commodity) {
                                owner.resources[hex.terrain.type] += 1;
                                owner.commodities[hex.terrain.commodity] += 1;
                            } else {
                                owner.resources[hex.terrain.type] += 2;
                            }
                        }
                    }
                });
            }
        });
    }

    resolveProgressDie(icon, redDie) {
        const domain = icon === '💰' ? 'trade' : (icon === '👑' ? 'politics' : 'science');
        this.players.forEach(p => {
            if (p.improvements[domain] + 1 >= redDie && p.improvements[domain] > 0) {
                const keys = Object.keys(p.resources);
                const bonus = keys[Math.floor(Math.random() * keys.length)];
                p.resources[bonus] += 1;
                this.log(`📜 ${p.name} reçoit un bonus Progrès (${domain}) : +1 ${bonus}.`);
            }
        });
    }

    resolveBarbarianAttack() {
        let totalCities = 0;
        let totalDefense = 0;
        const playerDefense = this.players.map(p => {
            const cities = this.vertices.filter(v => v.building && v.building.owner === p.id && v.building.type === 'city').length;
            const def = p.knights.filter(k => k.active).reduce((acc, k) => acc + k.level, 0);
            totalCities += cities;
            totalDefense += def;
            return { player: p, cities, def };
        });

        this.log(`⚔️ ATTAQUE DES BARBARES ! Défense active : ${totalDefense} vs Villes : ${totalCities}`);

        if (totalDefense >= totalCities) {
            playerDefense.sort((a, b) => b.def - a.def);
            if (playerDefense[0].def > 0) {
                playerDefense[0].player.vp += 1;
                this.log(`🏆 ${playerDefense[0].player.name} est Défenseur de Catane (+1 PV) !`);
            }
        } else {
            const victims = playerDefense.filter(pd => pd.cities > 0).sort((a, b) => a.def - b.def);
            if (victims.length > 0) {
                const loser = victims[0].player;
                const cityV = this.vertices.find(v => v.building && v.building.owner === loser.id && v.building.type === 'city');
                if (cityV) {
                    cityV.building.type = 'settlement';
                    loser.vp -= 1;
                    this.log(`💥 ${loser.name} perd une ville face aux barbares (-1 PV) !`);
                }
            }
        }

        // Tous les chevaliers redeviennent inactifs après l'assaut
        this.players.forEach(p => p.knights.forEach(k => k.active = false));
        this.renderBoard();
    }

    upgradeCity(domain) {
        const p = this.players[0];
        if (!this.diceRolled) return this.log("⚠️ Lancez d'abord les dés !");
        const hasCity = this.vertices.some(v => v.building && v.building.owner === p.id && v.building.type === 'city');
        if (!hasCity) return this.log("⚠️ Vous devez posséder au moins une ville !");

        const comMap = { trade: 'cloth', politics: 'coin', science: 'paper' };
        const comNeeded = comMap[domain];
        const cost = p.improvements[domain] + 1;

        if (cost > 5) return this.log("Niveau maximum atteint !");
        if (p.commodities[comNeeded] < cost) return this.log(`⚠️ Il vous faut ${cost} ${comNeeded} pour cette amélioration.`);

        p.commodities[comNeeded] -= cost;
        p.improvements[domain] += 1;
        if (p.improvements[domain] === 4) {
            p.vp += 2;
            this.log(`🏛️ MÉTROPOLE atteinte en ${domain} (+2 PV) !`);
        } else {
            this.log(`⬆️ Amélioration ${domain} passée au niveau ${p.improvements[domain]}.`);
        }
        this.updateUI();
        this.checkWin();
    }

    setBuildMode(mode) {
        this.buildMode = mode;
        document.querySelectorAll('.build-btn').forEach(b => b.classList.remove('selected'));
        if (mode) {
            const btn = document.getElementById(`btn-${mode}`);
            if (btn) btn.classList.add('selected');
        }
        this.renderBoard();
    }

    pay(player, cost) {
        for (let res in cost) {
            if (player.resources[res] < cost[res]) {
                this.log(`❌ Ressources personnelles insuffisantes (${res}).`);
                return false;
            }
        }
        for (let res in cost) player.resources[res] -= cost[res];
        return true;
    }

    endTurn() {
        this.diceRolled = false;
        this.setBuildMode(null);
        this.currentTurn = (this.currentTurn + 1) % this.players.length;
        this.updateUI();

        if (this.players[this.currentTurn].isAI) {
            document.getElementById('roll-btn').disabled = true;
            document.getElementById('end-turn-btn').disabled = true;
            setTimeout(() => this.playAITurn(), 600);
        } else {
            document.getElementById('roll-btn').disabled = false;
            document.getElementById('end-turn-btn').disabled = true;
            this.log("👉 C'est votre tour ! Lancez les dés.");
        }
    }

    playAITurn() {
        const bot = this.players[this.currentTurn];
        this.rollDice();

        // L'IA recrute un chevalier avec ses propres ressources
        if (bot.resources.sheep >= 1 && bot.resources.ore >= 1) {
            const freeV = this.vertices.find(v => !v.building && !v.knight);
            if (freeV) {
                bot.resources.sheep--;
                bot.resources.ore--;
                const k = { level: 1, active: false, owner: bot.id };
                freeV.knight = k;
                bot.knights.push(k);
                this.log(`🤖 ${bot.name} recrute un chevalier (inactif).`);
            }
        }
        // L'IA active son chevalier avec 1 Blé personnel
        if (bot.resources.wheat >= 1) {
            const inactiveK = bot.knights.find(k => !k.active);
            if (inactiveK) {
                bot.resources.wheat--;
                inactiveK.active = true;
                this.log(`⚡ ${bot.name} active son chevalier avec 1 Blé.`);
            }
        }

        this.renderBoard();
        this.updateUI();
        this.checkWin();
        setTimeout(() => this.endTurn(), 900);
    }

    checkWin() {
        const winner = this.players.find(p => p.vp >= this.vpTarget);
        if (winner) {
            alert(`🎉 VICTOIRE ! ${winner.name} remporte la partie avec ${winner.vp} Points de Victoire !`);
            location.reload();
        }
    }

    updateUI() {
        const me = this.players[0];
        if (!me) return;

        // Mise à jour de VOTRE main personnelle uniquement
        ['wood', 'brick', 'sheep', 'wheat', 'ore'].forEach(r => document.getElementById(`res-${r}`).textContent = me.resources[r]);
        ['cloth', 'coin', 'paper'].forEach(c => document.getElementById(`com-${c}`).textContent = me.commodities[c]);
        ['trade', 'politics', 'science'].forEach(i => {
            const lvl = me.improvements[i];
            document.getElementById(`lvl-${i}`).textContent = lvl;
            document.getElementById(`cost-${i}`).textContent = Math.min(5, lvl + 1);
        });

        // Bandeau de tour
        const banner = document.getElementById('turn-banner');
        if (this.setupPhase) {
            banner.textContent = this.setupStep === 0 ? "Placement 1 : Colonie + Route" : "Placement 2 : Ville + Route";
            banner.style.background = "#e67e22";
        } else {
            const cur = this.players[this.currentTurn];
            banner.textContent = cur.id === 0 ? "C'est votre tour !" : `Tour de ${cur.name}...`;
            banner.style.background = cur.color;
        }

        // Piste barbare
        const steps = document.querySelectorAll('#barbarian-steps .step');
        steps.forEach((s, idx) => s.classList.toggle('active', idx <= this.barbarianPos));

        const totalCities = this.vertices.filter(v => v.building && v.building.type === 'city').length;
        const totalDef = this.players.reduce((acc, p) => acc + p.knights.filter(k => k.active).reduce((s, k) => s + k.level, 0), 0);
        document.getElementById('defense-status').textContent = `🛡️ Défense: ${totalDef} | 🏙️ Villes: ${totalCities}`;

        // Panneau latéral montrant clairement les mains INDIVIDUELLES de chaque joueur
        const pList = document.getElementById('players-list');
        pList.innerHTML = this.players.map(p => {
            const resCount = Object.values(p.resources).reduce((a, b) => a + b, 0);
            const comCount = Object.values(p.commodities).reduce((a, b) => a + b, 0);
            const activeDef = p.knights.filter(k => k.active).reduce((s, k) => s + k.level, 0);
            const isTurn = !this.setupPhase && this.currentTurn === p.id;
            return `
            <div class="player-card ${isTurn ? 'active-turn' : ''}" style="border-left-color: ${p.color}">
                <div class="p-header">
                    <span>${p.name}</span>
                    <span>🏆 ${p.vp} / ${this.vpTarget} PV</span>
                </div>
                <div class="p-stats">
                    <span title="Cartes Ressources en main">🃏 ${resCount} Res.</span>
                    <span title="Cartes Marchandises en main">📦 ${comCount} March.</span>
                    <span title="Force des chevaliers actifs">⚔️ ${activeDef} Actif</span>
                </div>
            </div>`;
        }).join('');
    }

    log(msg) {
        const box = document.getElementById('log-entries');
        box.innerHTML = `<div>• ${msg}</div>` + box.innerHTML;
    }
}

const game = new ColonistKnightsGame();

document.getElementById('start-btn').onclick = () => {
    const count = parseInt(document.getElementById('player-count').value, 10);
    const vp = parseInt(document.getElementById('vp-target').value, 10);
    const diff = document.getElementById('ai-difficulty').value;
    document.getElementById('setup-modal').classList.add('hidden');
    document.getElementById('game-container').classList.remove('hidden');
    game.init(count, vp, diff);
};

document.getElementById('roll-btn').onclick = () => game.rollDice();
document.getElementById('end-turn-btn').onclick = () => game.endTurn();
document.getElementById('rules-btn').onclick = () => document.getElementById('rules-modal').classList.remove('hidden');
