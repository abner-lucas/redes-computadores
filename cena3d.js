/**
 * ABERTURA 3D: a viagem do pacote.
 * Uma mensagem desce as 7 camadas do modelo OSI no PC (ganhando uma etiqueta por camada),
 * atravessa o switch e o roteador pelo cabo e sobe as 7 camadas no servidor.
 * As etapas vêm de logica.js (Redes.viagemPacote), já testada.
 * Sem WebGL, ou se o Three.js não carregar, fica o desenho em SVG e o registro continua.
 * Modo calmo / movimento reduzido: nada anda sozinho; o aluno avança com o botão "Próximo passo".
 */
const R = window.Redes;
const raiz = document.documentElement;
const alvo = document.getElementById('cena-3d');
const elPdu = document.getElementById('registro-pdu');
const elTexto = document.getElementById('registro-texto');
const botPausa = document.getElementById('cena-pausa');
const botPasso = document.getElementById('cena-passo');
const reduzir = matchMedia('(prefers-reduced-motion: reduce)');
const calmo = () => raiz.dataset.calmo === 'sim' || reduzir.matches;

const viagem = R.viagemPacote('Olá, rede!');
const ETAPAS = viagem.etapas;
const DUR = 1300;          // ms por etapa
const PAUSA_FIM = 2200;    // ms parado no destino antes de recomeçar
const COR_CAMADA = { 7: 0xc9b8e6, 6: 0xe6b8d2, 5: 0xf0c9a0, 4: 0x9fd4b4, 3: 0xa9c8ef, 2: 0xe8d58e, 1: 0x7fd6ff };

const estado = { etapa: 0, t: 0, pausado: false, visivel: true, ultimo: 0 };
let desenho = null; // { atualizar(etapa, frac), render() }

/* ---------- registro (vale para 3D e plano B) ---------- */
function mostrarEtapa(i) {
    const e = ETAPAS[i];
    if (!e) return;
    elPdu.textContent = e.lado === 'caminho' ? e.nome : e.pdu;
    elTexto.textContent = e.texto;
    alvo.dataset.lado = e.lado;
}

/* ---------- posições da cena ---------- */
const X_ORIGEM = -4.2, X_DESTINO = 4.2, X_SWITCH = -1.4, X_ROTEADOR = 1.4;
const yCamada = (n) => 0.55 + (n - 1) * 0.52;
function pontoDaEtapa(e) {
    if (e.lado === 'origem') return [X_ORIGEM, yCamada(e.n)];
    if (e.lado === 'destino') return [X_DESTINO, yCamada(e.n)];
    return [e.nome === 'Switch' ? X_SWITCH : X_ROTEADOR, 0.62];
}

/* ---------- 3D ---------- */
async function montar3D() {
    const teste = document.createElement('canvas');
    if (!(teste.getContext('webgl2') || teste.getContext('webgl'))) throw new Error('sem WebGL');
    const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    renderer.domElement.setAttribute('aria-hidden', 'true');
    alvo.prepend(renderer.domElement);

    const cena = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    const mundo = new THREE.Group();
    cena.add(mundo);

    cena.add(new THREE.AmbientLight(0xffffff, 1.1));
    const sol = new THREE.DirectionalLight(0xffffff, 1.6);
    sol.position.set(3, 8, 6);
    cena.add(sol);

    // piso: uma grade discreta, como uma planta de rede
    const grade = new THREE.GridHelper(16, 16, 0x3a4e7c, 0x26365c);
    grade.material.transparent = true; grade.material.opacity = 0.35;
    mundo.add(grade);

    // duas pilhas de 7 camadas (PC e servidor)
    function pilha(x) {
        const camadas = {};
        for (let n = 1; n <= 7; n++) {
            const mat = new THREE.MeshStandardMaterial({ color: COR_CAMADA[n], transparent: true, opacity: 0.38, roughness: 0.6, emissive: COR_CAMADA[n], emissiveIntensity: 0 });
            const placa = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.36, 1.1), mat);
            placa.position.set(x, yCamada(n), 0);
            mundo.add(placa);
            camadas[n] = placa;
        }
        return camadas;
    }
    const pilhaOrigem = pilha(X_ORIGEM), pilhaDestino = pilha(X_DESTINO);

    // equipamentos
    function caixa(x, largura, cor) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(largura, 0.34, 0.9), new THREE.MeshStandardMaterial({ color: 0x16213d, roughness: 0.5, emissive: cor, emissiveIntensity: 0.05 }));
        m.position.set(x, 0.3, 0);
        mundo.add(m);
        // LEDs na frente
        for (let i = 0; i < 4; i++) {
            const led = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), new THREE.MeshBasicMaterial({ color: cor }));
            led.position.set(x - largura / 2 + 0.25 + i * 0.18, 0.36, 0.46);
            mundo.add(led);
        }
        return m;
    }
    const eqSwitch = caixa(X_SWITCH, 1.4, 0x7fd39c);
    const eqRoteador = caixa(X_ROTEADOR, 1.1, 0x7fb2f0);

    // cabos (tubos finos) ligando PC → switch → roteador → servidor
    const curva = new THREE.CatmullRomCurve3([
        new THREE.Vector3(X_ORIGEM, 0.12, 0.2), new THREE.Vector3(X_SWITCH, 0.12, 0.2),
        new THREE.Vector3(X_ROTEADOR, 0.12, 0.2), new THREE.Vector3(X_DESTINO, 0.12, 0.2)
    ], false, 'catmullrom', 0);
    const cabo = new THREE.Mesh(new THREE.TubeGeometry(curva, 80, 0.035, 8, false), new THREE.MeshStandardMaterial({ color: 0x7fd6ff, emissive: 0x7fd6ff, emissiveIntensity: 0.35 }));
    mundo.add(cabo);

    // o pacote: um núcleo (dados) com cascas que crescem a cada etiqueta
    const pacote = new THREE.Group();
    const nucleo = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.6 }));
    pacote.add(nucleo);
    const casca = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), new THREE.MeshStandardMaterial({ color: 0xf0a067, transparent: true, opacity: 0.45, emissive: 0xf0a067, emissiveIntensity: 0.5 }));
    pacote.add(casca);
    const luz = new THREE.PointLight(0xffd9b0, 4, 3);
    pacote.add(luz);
    mundo.add(pacote);

    const ancoras = {
        origem: new THREE.Vector3(X_ORIGEM, yCamada(7) + 0.55, 0),
        destino: new THREE.Vector3(X_DESTINO, yCamada(7) + 0.55, 0),
        switch: new THREE.Vector3(X_SWITCH, -0.25, 0.4),
        roteador: new THREE.Vector3(X_ROTEADOR, -0.25, 0.4)
    };
    const rotulos = [...alvo.querySelectorAll('[data-rotulo]')];

    let largura = 0, altura = 0;
    function medir() {
        largura = alvo.clientWidth; altura = alvo.clientHeight;
        if (!largura || !altura) return;
        renderer.setSize(largura, altura, false);
        camera.aspect = largura / altura;
        // a cena tem ~10 unidades de largura: afasta a câmera em telas estreitas para caber
        const dist = Math.min(26, Math.max(11, 6.4 / (Math.tan(THREE.MathUtils.degToRad(18)) * camera.aspect)));
        camera.position.set(0, 3.4, dist);
        camera.lookAt(0, 1.45, 0);
        camera.updateProjectionMatrix();
    }
    new ResizeObserver(medir).observe(alvo);
    medir();

    const tmp = new THREE.Vector3();
    function posicionarRotulos() {
        mundo.updateMatrixWorld();
        rotulos.forEach((r) => {
            tmp.copy(ancoras[r.dataset.rotulo]).applyMatrix4(mundo.matrixWorld).project(camera);
            r.style.transform = `translate(${((tmp.x + 1) / 2) * largura}px, ${((1 - tmp.y) / 2) * altura}px) translate(-50%, -50%)`;
        });
    }

    alvo.classList.add('com-3d');
    let tempo = 0;
    return {
        atualizar(i, frac, dt) {
            tempo += dt;
            // a cena oscila perto da vista de frente (nunca de costas)
            mundo.rotation.y = calmo() ? -0.12 : -0.12 + Math.sin(tempo * 0.18) * 0.28;

            const e = ETAPAS[i], prox = ETAPAS[Math.min(i + 1, ETAPAS.length - 1)];
            const [x1, y1] = pontoDaEtapa(e), [x2, y2] = pontoDaEtapa(prox);
            const s = frac < 0.55 ? 0 : (frac - 0.55) / 0.45; // fica parado um pouco em cada etapa, depois anda
            const k = s * s * (3 - 2 * s);
            pacote.position.set(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k, 0.75);

            // tamanho da casca = quantas etiquetas o pacote carrega
            const etiquetas = e.lado === 'origem' ? 8 - e.n : e.lado === 'caminho' ? 7 : 7 - e.n;
            const alvoEsc = 1 + etiquetas * 0.16;
            casca.scale.setScalar(casca.scale.x + (alvoEsc - casca.scale.x) * Math.min(1, dt * 6));
            casca.visible = etiquetas > 0;
            pacote.rotation.y += calmo() ? 0 : dt * 0.8;

            // camada atual acende
            for (let n = 1; n <= 7; n++) {
                pilhaOrigem[n].material.emissiveIntensity = e.lado === 'origem' && e.n === n ? 0.9 : 0;
                pilhaOrigem[n].material.opacity = e.lado === 'origem' && e.n === n ? 0.85 : 0.38;
                pilhaDestino[n].material.emissiveIntensity = e.lado === 'destino' && e.n === n ? 0.9 : 0;
                pilhaDestino[n].material.opacity = e.lado === 'destino' && e.n === n ? 0.85 : 0.38;
            }
            eqSwitch.material.emissiveIntensity = e.nome === 'Switch' ? 0.8 : 0.05;
            eqRoteador.material.emissiveIntensity = e.nome === 'Roteador' ? 0.8 : 0.05;
            luz.intensity = calmo() ? 3 : 3 + Math.sin(tempo * 5) * 1.2;
        },
        render() { renderer.render(cena, camera); posicionarRotulos(); }
    };
}

/* ---------- laço único ---------- */
function quadro(agora) {
    const real = estado.ultimo ? Math.min(1, (agora - estado.ultimo) / 1000) : 0.016; // relógio real (etapas)
    const dt = Math.min(0.05, real); // passo curto para as animações suaves
    estado.ultimo = agora;
    const andando = !estado.pausado && !calmo() && estado.visivel && !document.hidden;
    if (andando) {
        estado.t += real * 1000;
        const limite = estado.etapa === ETAPAS.length - 1 ? PAUSA_FIM : DUR;
        if (estado.t >= limite) {
            estado.t = 0;
            estado.etapa = (estado.etapa + 1) % ETAPAS.length;
            mostrarEtapa(estado.etapa);
        }
    }
    if (desenho && estado.visivel) {
        const ultimo = estado.etapa === ETAPAS.length - 1;
        desenho.atualizar(estado.etapa, ultimo || !andando ? 0 : estado.t / DUR, dt);
        desenho.render();
    }
    requestAnimationFrame(quadro);
}

function sincronizarBotoes() {
    const parado = estado.pausado || calmo();
    botPausa.setAttribute('aria-pressed', String(estado.pausado));
    botPausa.textContent = estado.pausado ? 'Continuar' : 'Pausar';
    botPausa.hidden = calmo();
    botPasso.hidden = !parado;
}

botPausa.addEventListener('click', () => { estado.pausado = !estado.pausado; sincronizarBotoes(); });
botPasso.addEventListener('click', () => {
    estado.t = 0;
    estado.etapa = (estado.etapa + 1) % ETAPAS.length;
    mostrarEtapa(estado.etapa);
});
new MutationObserver(sincronizarBotoes).observe(raiz, { attributes: true, attributeFilter: ['data-calmo'] });
new IntersectionObserver(([e]) => { estado.visivel = e.isIntersecting; }, { threshold: 0.05 }).observe(alvo);

mostrarEtapa(0);
sincronizarBotoes();
montar3D()
    .then((d) => { desenho = d; })
    .catch(() => { alvo.classList.add('sem-3d'); })
    .finally(() => requestAnimationFrame(quadro));
