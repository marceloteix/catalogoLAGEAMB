document.addEventListener('DOMContentLoaded', () => {
    const catalogGrid = document.getElementById('catalogGrid');
    const searchInput = document.getElementById('searchInput');
    const projectOptions = document.getElementById('projectOptions');
    const categoryOptions = document.getElementById('categoryOptions');
    const projectSelectBox = document.getElementById('projectSelectBox');
    const categorySelectBox = document.getElementById('categorySelectBox');
    const clearFiltersBtn = document.getElementById('clearFiltersBtn');
    const resultsCount = document.getElementById('resultsCount'); // Contador de resultados

    // Variáveis do Modal
    const modalOverlay = document.getElementById('modalDetalhes');
    const fecharModalBtn = document.getElementById('fecharModal');
    const conteudoModal = document.getElementById('conteudoModal');

    let dadosCatalogo = [];

    // 1. Função assíncrona para ler o JSON gerado pelo Python
    async function carregarDados() {
        // Mostra o estado de carregamento com spinner
        catalogGrid.innerHTML =
            `<div class="grid-status"><div class="spinner"></div>Carregando catálogo de dados…</div>`;

        try {
            const resposta = await fetch('data/metadados.json');
            dadosCatalogo = await resposta.json();

            // ==============================================================================
            // REGRA DE ORDENAÇÃO: Força o projeto "Litoral" a aparecer no topo da lista
            // ==============================================================================
            dadosCatalogo.sort((a, b) => {
                const projetoA = (a['Projeto BDG'] || '').toLowerCase();
                const projetoB = (b['Projeto BDG'] || '').toLowerCase();

                const aTemLitoral = projetoA.includes('litoral');
                const bTemLitoral = projetoB.includes('litoral');

                if (aTemLitoral && !bTemLitoral) return -1; // Joga o A para o topo
                if (!aTemLitoral && bTemLitoral) return 1;  // Joga o B para o topo
                return 0; // Mantém a ordem original para os demais projetos
            });

            // Popula as opções do seletor de projetos dinamicamente
            preencherFiltros(dadosCatalogo);

            // Executa a primeira renderização exibindo todos
            aplicarFiltros();
        } catch (erro) {
            console.error("Erro ao carregar os dados do catálogo:", erro);
            catalogGrid.innerHTML =
                "<div class='grid-status erro'>Erro ao carregar o catálogo de dados.</div>";
            if (resultsCount) resultsCount.parentElement.style.display = 'none';
        }
    }

    // 2. Extrai os dados das colunas para criar os checkboxes
    function preencherFiltros(dados) {
        const projetos = new Set();

        dados.forEach(item => {
            if (item['Projeto BDG']) projetos.add(item['Projeto BDG'].trim());
        });

        // Ordena alfabeticamente e cria as opções de Projetos com Checkbox
        Array.from(projetos).sort().forEach(projeto => {
            const label = document.createElement('label');
            label.innerHTML = `<input type="checkbox" value="${projeto}"> ${projeto}`;
            projectOptions.appendChild(label);
        });

        // Ativa os cliques das novas listas customizadas
        configurarEventosDropdown();
    }

    // 3. Renderiza a estrutura visual dos Cards na tela
    function renderizarCatalogo(dados) {
        catalogGrid.innerHTML = '';

        if (dados.length === 0) {
            catalogGrid.innerHTML =
                "<div class='grid-status'>Nenhum dado encontrado para os filtros selecionados.</div>";
            return;
        }

        // Usa um fragmento para inserir tudo de uma vez (mais performático e suave)
        const fragmento = document.createDocumentFragment();

        dados.forEach((item, indice) => {
            const card = document.createElement('div');
            card.classList.add('card');

            // Índice usado pelo CSS para escalonar a entrada dos cards.
            // Limitamos a 20 para que listas grandes não fiquem "esperando" demais.
            card.style.setProperty('--ordem', Math.min(indice, 20));

            const resumoTexto = item['Resumo'] || 'Resumo não preenchido ou indisponível.';
            const linhagemTexto = item['Linhagem'] || 'Nenhuma linhagem informada.';
            const categoriaTexto = item['Categoria temática'] || 'Sem Categoria';

            card.innerHTML = `
                <div class="card-content">
                    <div class="tags-container">
                        <span class="card-tag">${item['Projeto BDG'] || 'Sem Projeto'}</span>
                        <span class="card-tag categoria">${categoriaTexto}</span>
                    </div>

                    <h3>${item['Titulo'] || 'Sem Título'}</h3>

                    <p class="resumo-texto resumo-curto">${resumoTexto}</p>
                </div>

                <button class="btn-ver-mais">Saiba Mais</button>
            `;

            const btnVerMais = card.querySelector('.btn-ver-mais');

            // Ao clicar, envia os dados para preencher o pop-up flutuante
            btnVerMais.addEventListener('click', () => {
                preencherEAbrirModal(item, categoriaTexto, resumoTexto, linhagemTexto);
            });

            fragmento.appendChild(card);
        });

        catalogGrid.appendChild(fragmento);
    }

    // 4. Lógica de Filtro Cruzado
    function aplicarFiltros() {
        const termoBusca = searchInput.value.toLowerCase();

        // Captura todos os checkboxes que o usuário marcou
        const projetosSelecionados = Array.from(projectOptions.querySelectorAll('input:checked')).map(cb => cb.value);
        const categoriasSelecionadas = Array.from(categoryOptions.querySelectorAll('input:checked')).map(cb => cb.value.toLowerCase());

        // Atualiza o texto visual das caixas (ex: "2 Categorias" ou "Todas as Categorias").
        // A seta (▼) é um pseudo-elemento ::after, então não é afetada por textContent.
        projectSelectBox.textContent = projetosSelecionados.length > 0 ? `${projetosSelecionados.length} Projeto(s)` : "Todos os Projetos";
        categorySelectBox.textContent = categoriasSelecionadas.length > 0 ? `${categoriasSelecionadas.length} Categoria(s)` : "Todas as Categorias";

        const dadosFiltrados = dadosCatalogo.filter(item => {
            const projetoItem = item['Projeto BDG'] || "";
            // O projeto passa no filtro se não houver nenhum selecionado OU se ele estiver na lista de selecionados
            const matchesProjeto = projetosSelecionados.length === 0 || projetosSelecionados.includes(projetoItem);

            const categoriaItem = item['Categoria temática'] ? item['Categoria temática'].trim().toLowerCase() : "";
            // A categoria passa no filtro se não houver nenhuma selecionada OU se ela estiver na lista
            const matchesCategoria = categoriasSelecionadas.length === 0 || categoriasSelecionadas.includes(categoriaItem);

            const titulo = (item['Titulo'] || '').toLowerCase();
            const arquivo = (item['Arquivo Fonte'] || '').toLowerCase();
            const resumo = (item['Resumo'] || '').toLowerCase();

            const matchesTexto = titulo.includes(termoBusca) ||
                                 arquivo.includes(termoBusca) ||
                                 resumo.includes(termoBusca);

            return matchesProjeto && matchesCategoria && matchesTexto;
        });

        atualizarContador(dadosFiltrados.length, dadosCatalogo.length);
        renderizarCatalogo(dadosFiltrados);
    }

    // 4b. Atualiza o contador de resultados
    function atualizarContador(exibidos, total) {
        if (!resultsCount) return;
        if (exibidos === total) {
            resultsCount.innerHTML = `<strong>${total}</strong> conjuntos de dados disponíveis`;
        } else {
            resultsCount.innerHTML = `Exibindo <strong>${exibidos}</strong> de <strong>${total}</strong> conjuntos de dados`;
        }
    }

    // 5. Comportamento Visual dos Dropdowns
    function configurarEventosDropdown() {
        // Abre um dropdown e garante que o outro feche (mantendo seta e borda sincronizadas)
        function alternar(selectBox, opcoes, outroSelectBox, outrasOpcoes) {
            const vaiAbrir = !opcoes.classList.contains('active');
            outrasOpcoes.classList.remove('active');
            outroSelectBox.classList.remove('active');
            opcoes.classList.toggle('active', vaiAbrir);
            selectBox.classList.toggle('active', vaiAbrir);
        }

        projectSelectBox.addEventListener('click', (e) => {
            e.stopPropagation();
            alternar(projectSelectBox, projectOptions, categorySelectBox, categoryOptions);
        });

        categorySelectBox.addEventListener('click', (e) => {
            e.stopPropagation();
            alternar(categorySelectBox, categoryOptions, projectSelectBox, projectOptions);
        });

        // Clica fora e todos os menus fecham
        document.addEventListener('click', () => {
            projectOptions.classList.remove('active');
            categoryOptions.classList.remove('active');
            projectSelectBox.classList.remove('active');
            categorySelectBox.classList.remove('active');
        });

        // Evita que o menu feche ao clicar numa checkbox
        projectOptions.addEventListener('click', (e) => e.stopPropagation());
        categoryOptions.addEventListener('click', (e) => e.stopPropagation());

        // Dispara o filtro automático assim que uma caixinha for clicada
        const checkboxes = document.querySelectorAll('.options-container input[type="checkbox"]');
        checkboxes.forEach(cb => {
            cb.addEventListener('change', aplicarFiltros);
        });
    }

    // 6. Controle do Modal (Pop-up)
    function preencherEAbrirModal(item, categoria, resumo, linhagem) {
        conteudoModal.innerHTML = `
            <div class="tags-container" style="margin-bottom: 15px;">
                <span class="card-tag">${item['Projeto BDG'] || 'Sem Projeto'}</span>
                <span class="card-tag categoria">${categoria}</span>
            </div>

            <h2 style="color: #6fb048; margin-bottom: 5px; font-size: 1.6rem;">${item['Titulo'] || 'Sem Título'}</h2>

            <div class="modal-grid">
                <div class="coluna-esquerda">
                    <h4 style="margin-bottom: 12px; color: #333; border-bottom: 2px solid #6fb048; display: inline-block; padding-bottom: 3px;">Resumo</h4>
                    <p style="font-size: 0.95rem; line-height: 1.6; color: #555; text-align: justify;">${resumo}</p>
                </div>

                <div class="coluna-direita">
                    <div class="detalhes-tecnicos">
                        <p style="margin-bottom: 10px; color: #444;"><strong>Arquivo Fonte:</strong> <br><span style="color: #222; font-family: monospace; font-size: 0.9rem;">${item['Arquivo Fonte'] || '-'}</span></p>
                        <p style="color: #444;"><strong>Camada (Layer):</strong> <br><span style="color: #222; font-family: monospace; font-size: 0.9rem;">${item['Camada (Layer)'] || '-'}</span></p>
                    </div>
                </div>
            </div>

            <div style="margin-top: 25px;">
                <h4 style="margin-bottom: 12px; color: #333; border-bottom: 2px solid #6fb048; display: inline-block; padding-bottom: 3px;">Linhagem</h4>
                <p style="font-size: 0.95rem; line-height: 1.6; color: #555; text-align: justify;">${linhagem}</p>
            </div>
        `;
        modalOverlay.classList.add('active');
        document.body.style.overflow = 'hidden'; // Evita que a página role por trás do modal
    }

    // Função única de fechamento (reaproveitada pelo X, pelo fundo e pela tecla Esc)
    function fecharModal() {
        modalOverlay.classList.remove('active');
        document.body.style.overflow = 'auto'; // Devolve o scroll
    }

    // Fechar modal no X
    fecharModalBtn.addEventListener('click', fecharModal);

    // Fechar modal clicando no fundo escuro
    modalOverlay.addEventListener('click', (e) => {
        if (e.target === modalOverlay) fecharModal();
    });

    // Fechar modal com a tecla Esc
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modalOverlay.classList.contains('active')) {
            fecharModal();
        }
    });

    // 7. Eventos Globais (Busca e Botão Limpar)

    // Barra de texto dispara o filtro ao digitar (com debounce para suavizar)
    let debounceBusca;
    searchInput.addEventListener('input', () => {
        clearTimeout(debounceBusca);
        debounceBusca = setTimeout(aplicarFiltros, 180);
    });

    // Botão Limpar Filtros
    clearFiltersBtn.addEventListener('click', () => {
        // 1. Limpa a barra de busca
        searchInput.value = '';

        // 2. Desmarca todos os checkboxes
        const checkboxes = document.querySelectorAll('.options-container input[type="checkbox"]');
        checkboxes.forEach(cb => cb.checked = false);

        // 3. Fecha eventuais dropdowns abertos
        projectOptions.classList.remove('active');
        categoryOptions.classList.remove('active');
        projectSelectBox.classList.remove('active');
        categorySelectBox.classList.remove('active');

        // 4. Aplica o filtro novamente (que vai exibir tudo por estar vazio)
        aplicarFiltros();
    });

    // Inicializa a aplicação
    carregarDados();
});
