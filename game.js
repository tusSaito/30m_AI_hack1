/*
 * Kizuna Quest 3D — "絆の光"
 * --------------------------------
 * プレイヤーとパートナーは「絆の光」で結ばれている。
 * 離れすぎると絆が切れてゲームオーバー。
 * 二人で絆クリスタルを集めよう。
 *
 * セキュリティ方針:
 *  - 外部通信なし / CSP connect-src 'none'
 *  - innerHTML 不使用 (textContent / classList のみ)
 *  - eval / Function コンストラクタ不使用
 *  - ユーザー入力 (キー) は厳格な allow-list 判定
 *  - 即時関数 (IIFE) でグローバル汚染を防止
 *  - 数値は isFinite でクランプし NaN 汚染を防止
 */
(function () {
    "use strict";

    if (typeof THREE === "undefined") {
        console.error("[Kizuna] THREE.js の読み込みに失敗しました。");
        return;
    }

    // ---------- Constants ----------
    const ARENA_RADIUS = 42;
    const MAX_BOND_DISTANCE = 18;
    const WARNING_DISTANCE = 12;
    const PLAYER_SPEED = 14;
    const PLAYER_DASH = 22;
    const PARTNER_FOLLOW_SPEED = 11;
    const GRAVITY = -32;
    const JUMP_VELOCITY = 11;
    const CRYSTAL_COUNT = 10;
    const BOND_REGEN_PER_SEC = 7;
    const BOND_DRAIN_PER_SEC = 22;
    const COLLECT_RADIUS = 1.9;

    // Key allow-list (厳格)
    const KEY_CODES = Object.freeze({
        KeyW: "forward", ArrowUp: "forward",
        KeyS: "back",    ArrowDown: "back",
        KeyA: "left",    ArrowLeft: "left",
        KeyD: "right",   ArrowRight: "right",
        Space: "jump",
        ShiftLeft: "dash", ShiftRight: "dash"
    });

    // ---------- DOM refs (textContent 専用で安全) ----------
    const canvas = document.getElementById("game-canvas");
    const overlay = document.getElementById("overlay");
    const overlayTitle = document.getElementById("overlay-title");
    const overlayMessage = document.getElementById("overlay-message");
    const startBtn = document.getElementById("start-btn");
    const scoreEl = document.getElementById("score");
    const collectedEl = document.getElementById("collected");
    const timeEl = document.getElementById("time");
    const bondBar = document.getElementById("bond-bar");
    const bondValue = document.getElementById("bond-value");

    // ---------- THREE basics ----------
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x05020f);
    scene.fog = new THREE.Fog(0x05020f, 40, 110);

    const camera = new THREE.PerspectiveCamera(
        62, window.innerWidth / window.innerHeight, 0.1, 400
    );
    camera.position.set(0, 14, 22);

    const renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: true,
        powerPreference: "high-performance"
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;

    // ---------- Lights ----------
    scene.add(new THREE.AmbientLight(0x6a6cff, 0.35));

    const keyLight = new THREE.DirectionalLight(0xffeecc, 1.1);
    keyLight.position.set(18, 32, 14);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 90;
    keyLight.shadow.camera.left = -50;
    keyLight.shadow.camera.right = 50;
    keyLight.shadow.camera.top = 50;
    keyLight.shadow.camera.bottom = -50;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xff7ad1, 0.6);
    rimLight.position.set(-20, 10, -14);
    scene.add(rimLight);

    // ---------- Arena (円形の浮島) ----------
    const arenaGeo = new THREE.CylinderGeometry(ARENA_RADIUS, ARENA_RADIUS - 2, 2, 64);
    const arenaMat = new THREE.MeshStandardMaterial({
        color: 0x1a1240,
        metalness: 0.2,
        roughness: 0.75,
        emissive: 0x0a0420,
        emissiveIntensity: 0.4
    });
    const arena = new THREE.Mesh(arenaGeo, arenaMat);
    arena.position.y = -1;
    arena.receiveShadow = true;
    scene.add(arena);

    // Arena top ring glow
    const ringGeo = new THREE.TorusGeometry(ARENA_RADIUS - 0.4, 0.18, 16, 96);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x7ae7ff });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.02;
    scene.add(ring);

    // ---------- Starfield ----------
    (function addStars() {
        const starGeo = new THREE.BufferGeometry();
        const count = 500;
        const pos = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            const r = 120 + Math.random() * 80;
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            pos[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
            pos[i * 3 + 1] = r * Math.cos(phi) * 0.5 + 20;
            pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
        }
        starGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        const starMat = new THREE.PointsMaterial({
            color: 0xffffff, size: 0.8, sizeAttenuation: true, transparent: true, opacity: 0.85
        });
        scene.add(new THREE.Points(starGeo, starMat));
    })();

    // ---------- Entities ----------
    function makeCharacter(color, emissive) {
        const group = new THREE.Group();

        const bodyGeo = new THREE.SphereGeometry(0.9, 32, 32);
        const bodyMat = new THREE.MeshStandardMaterial({
            color: color, emissive: emissive, emissiveIntensity: 0.7,
            metalness: 0.2, roughness: 0.35
        });
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.castShadow = true;
        body.position.y = 1.1;
        group.add(body);

        // Halo
        const haloGeo = new THREE.TorusGeometry(1.15, 0.08, 10, 48);
        const haloMat = new THREE.MeshBasicMaterial({ color: emissive, transparent: true, opacity: 0.85 });
        const halo = new THREE.Mesh(haloGeo, haloMat);
        halo.rotation.x = Math.PI / 2;
        halo.position.y = 1.1;
        group.add(halo);

        // Point light aura
        const aura = new THREE.PointLight(emissive, 1.2, 10, 2);
        aura.position.y = 1.2;
        group.add(aura);

        group.userData = {
            velocity: new THREE.Vector3(),
            onGround: true,
            body: body,
            halo: halo
        };
        return group;
    }

    const player = makeCharacter(0x7ae7ff, 0x4ad6ff);
    player.position.set(-3, 0, 0);
    scene.add(player);

    const partner = makeCharacter(0xff7ad1, 0xff4ab0);
    partner.position.set(3, 0, 0);
    scene.add(partner);

    // ---------- Bond Line (LineDashed glowing) ----------
    const bondGeo = new THREE.BufferGeometry();
    const bondPositions = new Float32Array(6);
    bondGeo.setAttribute("position", new THREE.BufferAttribute(bondPositions, 3));
    const bondMat = new THREE.LineBasicMaterial({
        color: 0xffe88a, linewidth: 2, transparent: true, opacity: 0.95
    });
    const bondLine = new THREE.Line(bondGeo, bondMat);
    scene.add(bondLine);

    // Thicker tube bond via TubeGeometry would be heavier; use multiple parallel lines for glow.
    function makeGlowLine(color, opacity) {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
        const m = new THREE.LineBasicMaterial({ color: color, transparent: true, opacity: opacity });
        return new THREE.Line(g, m);
    }
    const bondGlow1 = makeGlowLine(0xffffff, 0.45);
    const bondGlow2 = makeGlowLine(0xff7ad1, 0.35);
    scene.add(bondGlow1);
    scene.add(bondGlow2);

    // ---------- Crystals ----------
    const crystals = [];
    const crystalGeo = new THREE.OctahedronGeometry(0.7, 0);
    function spawnCrystal() {
        const mat = new THREE.MeshStandardMaterial({
            color: 0xffe88a, emissive: 0xffc04a,
            emissiveIntensity: 1.1, metalness: 0.6, roughness: 0.15
        });
        const mesh = new THREE.Mesh(crystalGeo, mat);
        mesh.castShadow = true;
        // ランダム配置 (アリーナ内)
        const angle = Math.random() * Math.PI * 2;
        const r = 6 + Math.random() * (ARENA_RADIUS - 10);
        mesh.position.set(Math.cos(angle) * r, 1.2, Math.sin(angle) * r);
        mesh.userData.spin = Math.random() * Math.PI * 2;
        mesh.userData.bob = Math.random() * Math.PI * 2;
        scene.add(mesh);
        crystals.push(mesh);
    }
    for (let i = 0; i < CRYSTAL_COUNT; i++) spawnCrystal();

    // ---------- Particles on collect ----------
    const particlePool = [];
    function spawnBurst(pos, color) {
        const count = 14;
        for (let i = 0; i < count; i++) {
            const g = new THREE.SphereGeometry(0.12, 6, 6);
            const m = new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 1 });
            const p = new THREE.Mesh(g, m);
            p.position.copy(pos);
            const v = new THREE.Vector3(
                (Math.random() - 0.5) * 8,
                Math.random() * 6 + 1,
                (Math.random() - 0.5) * 8
            );
            p.userData = { v: v, life: 0.9 };
            scene.add(p);
            particlePool.push(p);
        }
    }

    // ---------- Input (allow-list) ----------
    const input = { forward: 0, back: 0, left: 0, right: 0, jump: false, dash: false };

    function handleKey(e, down) {
        const action = Object.prototype.hasOwnProperty.call(KEY_CODES, e.code)
            ? KEY_CODES[e.code] : null;
        if (!action) return;
        e.preventDefault();
        if (action === "jump") { input.jump = down; return; }
        if (action === "dash") { input.dash = down; return; }
        input[action] = down ? 1 : 0;
    }
    window.addEventListener("keydown", function (e) { handleKey(e, true); });
    window.addEventListener("keyup",   function (e) { handleKey(e, false); });

    // ---------- Resize ----------
    function onResize() {
        const w = window.innerWidth, h = window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
    }
    window.addEventListener("resize", onResize);

    // ---------- Game State ----------
    const state = {
        running: false,
        gameOver: false,
        bond: 100,
        score: 0,
        collected: 0,
        elapsed: 0,
        startTime: 0
    };

    function clamp(v, lo, hi) {
        if (!Number.isFinite(v)) return lo;
        return v < lo ? lo : (v > hi ? hi : v);
    }

    function setBond(v) {
        state.bond = clamp(v, 0, 100);
        bondBar.value = state.bond;
        bondValue.textContent = String(Math.round(state.bond));
        if (state.bond < 35) {
            bondBar.classList.add("danger");
        } else {
            bondBar.classList.remove("danger");
        }
    }

    function setScore(v) {
        state.score = Math.max(0, Math.floor(v));
        scoreEl.textContent = String(state.score);
    }

    function setCollected(v) {
        state.collected = Math.max(0, Math.floor(v));
        collectedEl.textContent = String(state.collected);
    }

    function resetGame() {
        state.running = true;
        state.gameOver = false;
        state.elapsed = 0;
        state.startTime = performance.now();
        setScore(0);
        setCollected(0);
        setBond(100);

        player.position.set(-3, 0, 0);
        player.userData.velocity.set(0, 0, 0);
        partner.position.set(3, 0, 0);
        partner.userData.velocity.set(0, 0, 0);

        // reset crystals
        for (const c of crystals) scene.remove(c);
        crystals.length = 0;
        for (let i = 0; i < CRYSTAL_COUNT; i++) spawnCrystal();
    }

    function endGame(reason) {
        state.running = false;
        state.gameOver = true;
        overlay.classList.remove("hidden");
        // textContent のみ使用 (XSS 安全)
        overlayTitle.textContent = reason === "win" ? "✨ 絆の勝利 ✨" : "絆が途切れてしまった…";
        const final = "最終スコア: " + state.score + "   時間: " + state.elapsed.toFixed(1) + "秒";
        overlayMessage.textContent = reason === "win"
            ? "全てのクリスタルを集めた！二人の絆は永遠に輝く。\n" + final
            : "パートナーから離れすぎてしまった…\n" + final;
        startBtn.textContent = "もう一度";
    }

    // ---------- Game Loop ----------
    const tmpVec = new THREE.Vector3();
    const tmpVec2 = new THREE.Vector3();
    const clock = new THREE.Clock();

    function update(dt) {
        if (!state.running) return;

        state.elapsed += dt;
        timeEl.textContent = state.elapsed.toFixed(1);

        // --- Player movement (camera-relative) ---
        const camForward = tmpVec.set(
            camera.position.x - player.position.x,
            0,
            camera.position.z - player.position.z
        ).normalize().multiplyScalar(-1);
        const camRight = tmpVec2.set(camForward.z, 0, -camForward.x);

        const moveX = (input.right - input.left);
        const moveZ = (input.forward - input.back);

        const speed = input.dash ? PLAYER_DASH : PLAYER_SPEED;
        const pv = player.userData.velocity;
        pv.x = (camForward.x * moveZ + camRight.x * moveX) * speed;
        pv.z = (camForward.z * moveZ + camRight.z * moveX) * speed;

        // jump / gravity
        if (input.jump && player.userData.onGround) {
            pv.y = JUMP_VELOCITY;
            player.userData.onGround = false;
        }
        pv.y += GRAVITY * dt;

        player.position.addScaledVector(pv, dt);
        if (player.position.y <= 0) {
            player.position.y = 0;
            pv.y = 0;
            player.userData.onGround = true;
        }

        // Clamp to arena (disc)
        const distFromCenter = Math.hypot(player.position.x, player.position.z);
        if (distFromCenter > ARENA_RADIUS - 1.2) {
            const k = (ARENA_RADIUS - 1.2) / distFromCenter;
            player.position.x *= k;
            player.position.z *= k;
        }

        // --- Partner AI: follow player with spring ---
        const toPlayer = tmpVec.subVectors(player.position, partner.position);
        const dist = toPlayer.length();
        const follow = Math.max(0, dist - 2.2); // keep small gap
        if (dist > 0.001) toPlayer.normalize();
        const spd = PARTNER_FOLLOW_SPEED + follow * 1.5;
        const partnerVel = partner.userData.velocity;
        partnerVel.x = toPlayer.x * spd * Math.min(1, follow);
        partnerVel.z = toPlayer.z * spd * Math.min(1, follow);
        partnerVel.y += GRAVITY * dt;

        partner.position.addScaledVector(partnerVel, dt);
        if (partner.position.y <= 0) {
            partner.position.y = 0;
            partnerVel.y = 0;
        }
        // Clamp partner too
        const pDist = Math.hypot(partner.position.x, partner.position.z);
        if (pDist > ARENA_RADIUS - 1.2) {
            const k = (ARENA_RADIUS - 1.2) / pDist;
            partner.position.x *= k;
            partner.position.z *= k;
        }

        // Partner looks toward player
        partner.lookAt(player.position.x, partner.position.y + 1, player.position.z);

        // --- Bond distance / strength ---
        const bondDist = player.position.distanceTo(partner.position);
        if (bondDist > WARNING_DISTANCE) {
            const over = Math.min(1, (bondDist - WARNING_DISTANCE) / (MAX_BOND_DISTANCE - WARNING_DISTANCE));
            setBond(state.bond - BOND_DRAIN_PER_SEC * over * dt);
        } else {
            setBond(state.bond + BOND_REGEN_PER_SEC * dt);
        }

        // Bond line color & opacity
        const danger = bondDist > WARNING_DISTANCE;
        bondMat.color.setHex(danger ? 0xff5b6a : 0xffe88a);
        bondGlow2.material.color.setHex(danger ? 0xff9060 : 0xff7ad1);
        const pulse = 0.75 + Math.sin(state.elapsed * 6) * 0.2;
        bondMat.opacity = pulse;
        bondGlow1.material.opacity = pulse * 0.5;
        bondGlow2.material.opacity = pulse * 0.4;

        // Update bond line positions (with a sag)
        const ax = player.position.x, ay = player.position.y + 1.1, az = player.position.z;
        const bx = partner.position.x, by = partner.position.y + 1.1, bz = partner.position.z;
        updateLine(bondLine, ax, ay, az, bx, by, bz, 0);
        updateLine(bondGlow1, ax, ay + 0.06, az, bx, by + 0.06, bz, 0);
        updateLine(bondGlow2, ax, ay - 0.06, az, bx, by - 0.06, bz, 0);

        // --- Crystals animate + collect ---
        for (let i = crystals.length - 1; i >= 0; i--) {
            const c = crystals[i];
            c.userData.spin += dt * 2;
            c.userData.bob += dt * 3;
            c.rotation.y = c.userData.spin;
            c.rotation.x = c.userData.spin * 0.7;
            c.position.y = 1.2 + Math.sin(c.userData.bob) * 0.25;

            const dP = c.position.distanceTo(player.position);
            const dQ = c.position.distanceTo(partner.position);
            if (dP < COLLECT_RADIUS || dQ < COLLECT_RADIUS) {
                const together = (dP < COLLECT_RADIUS * 1.8 && dQ < COLLECT_RADIUS * 1.8);
                const gained = together ? 200 : 100;
                setScore(state.score + gained);
                setCollected(state.collected + 1);
                if (together) setBond(state.bond + 10);
                spawnBurst(c.position, together ? 0xffe88a : 0x7ae7ff);
                scene.remove(c);
                crystals.splice(i, 1);
            }
        }

        // --- Particles ---
        for (let i = particlePool.length - 1; i >= 0; i--) {
            const p = particlePool[i];
            p.userData.life -= dt;
            if (p.userData.life <= 0) {
                scene.remove(p);
                p.geometry.dispose();
                p.material.dispose();
                particlePool.splice(i, 1);
                continue;
            }
            p.userData.v.y += GRAVITY * dt * 0.5;
            p.position.addScaledVector(p.userData.v, dt);
            p.material.opacity = Math.max(0, p.userData.life);
        }

        // --- Camera follow ---
        const camTarget = tmpVec.set(
            player.position.x - Math.sin(state.elapsed * 0.05) * 2,
            player.position.y + 8,
            player.position.z + 18
        );
        camera.position.lerp(camTarget, Math.min(1, dt * 3));
        camera.lookAt(player.position.x, player.position.y + 1, player.position.z);

        // --- Win / Lose ---
        if (state.bond <= 0 || bondDist > MAX_BOND_DISTANCE + 4) {
            endGame("lose");
        } else if (crystals.length === 0) {
            endGame("win");
        }
    }

    function updateLine(line, ax, ay, az, bx, by, bz, sag) {
        const pos = line.geometry.attributes.position.array;
        pos[0] = ax; pos[1] = ay - sag; pos[2] = az;
        pos[3] = bx; pos[4] = by - sag; pos[5] = bz;
        line.geometry.attributes.position.needsUpdate = true;
    }

    function renderLoop() {
        const dt = Math.min(0.05, clock.getDelta());
        update(dt);

        // halo idle rotation
        player.userData.halo.rotation.z += dt * 1.2;
        partner.userData.halo.rotation.z -= dt * 1.1;

        renderer.render(scene, camera);
        requestAnimationFrame(renderLoop);
    }

    // ---------- Start / restart ----------
    function startGame() {
        overlay.classList.add("hidden");
        resetGame();
    }
    startBtn.addEventListener("click", startGame);
    // Enter でスタート (allow-list)
    window.addEventListener("keydown", function (e) {
        if (!state.running && (e.code === "Enter" || e.code === "NumpadEnter")) {
            e.preventDefault();
            startGame();
        }
    });

    onResize();
    renderLoop();
})();
