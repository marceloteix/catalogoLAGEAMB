document.addEventListener('DOMContentLoaded', () => {
    const catalogGrid = document.getElementById('catalogGrid');
    const searchInput = document.getElementById('searchInput');
    const projectSelect = document.getElementById('projectSelect');
    const categorySelect = document.getElementById('categorySelect');
    let dadosCatalogo = [];

    // 1. Função assíncrona para ler o JSON gerado pelo Python
    async function carregarDados() {
        try {
            const resposta = await fetch('data/metadados.json');
            dadosCatalogo = await resposta.json();
            
            // ==============================================================================
            // NOVA REGRA DE ORDENAÇÃO: Força o projeto "Litoral" a aparecer no topo da lista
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
            
            // Popula as opções dos seletores dinamicamente
            preencherFiltros(dadosCatalogo);
            
            // Executa a primeira renderização exibindo todos, mas com o Litoral no topo
            aplicarFiltros(); 
        } catch (erro) {
            console.error("Erro ao carregar os dados do catálogo:", erro);
            catalogGrid.innerHTML = "<p style='grid-column: 1/-1; text-align: center; color: #d9534f; font-weight: 600;'>Erro ao carregar o catálogo de dados.</p>";
        }
    }

    // 2. Extrai os dados das colunas para preencher os dropdowns (removendo duplicados)
    function preencherFiltros(dados) {
        const projetos = new Set();
        const categorias = new Set();
        
        dados.forEach(item => {
            if (item['Projeto BDG']) projetos.add(item['Projeto BDG'].trim());
            if (item['Categoria temática']) categorias.add(item['Categoria temática'].trim());
        });

        // Ordena alfabeticamente e adiciona ao select de Projetos
        Array.from(projetos).sort().forEach(projeto => {
            const option = document.createElement('option');
            option.value = projeto;
            option.textContent = projeto;
            projectSelect.appendChild(option);
        });

        // Ordena alfabeticamente e adiciona ao select de Categorias Temáticas
        Array.from(categorias).sort().forEach(categoria => {
            const option = document.createElement('option');
            option.value = categoria;
            option.textContent = categoria;
            categorySelect.appendChild(option);
        });
        
        // A regra que forçava a seleção do select foi removida daqui.
        // O select ficará naturalmente em "Todos os Projetos".
    }

    // 3. Renderiza a estrutura visual dos Cards na tela
    function renderizarCatalogo(dados) {
        catalogGrid.innerHTML = ''; 

        if (dados.length === 0) {
            catalogGrid.innerHTML = "<p style='grid-column: 1/-1; text-align: center; color: #777; margin-top: 20px;'>Nenhum dado encontrado para os filtros selecionados.</p>";
            return;
        }

        dados.forEach(item => {
            const card = document.createElement('div');
            card.classList.add('card');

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

                    <div class="detalhes-extras" style="display: none;">
                        <p><strong>Arquivo Fonte:</strong> ${item['Arquivo Fonte'] || '-'}</p>
                        <p><strong>Camada (Layer):</strong> ${item['Camada (Layer)'] || '-'}</p>
                        <hr style="border: 0; border-top: 1px solid #eee; margin: 15px 0;">
                        <p><strong>Linhagem:</strong> ${linhagemTexto}</p>
                    </div>
                </div>
                
                <button class="btn-ver-mais">Saiba Mais</button>
            `;

            const btnVerMais = card.querySelector('.btn-ver-mais');
            const detalhesExtras = card.querySelector('.detalhes-extras');
            const paragrafoResumo = card.querySelector('.resumo-texto');

            btnVerMais.addEventListener('click', () => {
                const estaVisivel = detalhesExtras.style.display === 'block';

                if (estaVisivel) {
                    detalhesExtras.style.display = 'none';
                    paragrafoResumo.classList.add('resumo-curto'); 
                    btnVerMais.textContent = 'Saiba Mais';
                } else {
                    detalhesExtras.style.display = 'block';
                    paragrafoResumo.classList.remove('resumo-curto'); 
                    btnVerMais.textContent = 'Ver Menos';
                }
            });

            catalogGrid.appendChild(card);
        });
    }

    // 4. Lógica de Filtro Cruzado
    function aplicarFiltros() {
        const termoBusca = searchInput.value.toLowerCase();
        const projetoSelecionado = projectSelect.value;
        const categoriaSelecionada = categorySelect.value;

        const dadosFiltrados = dadosCatalogo.filter(item => {
            const matchesProjeto = projetoSelecionado === "" || item['Projeto BDG'] === projetoSelecionado;
            const matchesCategoria = categoriaSelecionada === "" || item['Categoria temática'] === categoriaSelecionada;

            const titulo = (item['Titulo'] || '').toLowerCase();
            const arquivo = (item['Arquivo Fonte'] || '').toLowerCase();
            const resumo = (item['Resumo'] || '').toLowerCase();

            const matchesTexto = titulo.includes(termoBusca) || 
                                 arquivo.includes(termoBusca) || 
                                 resumo.includes(termoBusca);

            return matchesProjeto && matchesCategoria && matchesTexto;
        });

        renderizarCatalogo(dadosFiltrados);
    }

    // Ouvintes de Eventos
    searchInput.addEventListener('input', aplicarFiltros);
    projectSelect.addEventListener('change', aplicarFiltros);
    categorySelect.addEventListener('change', aplicarFiltros);

    // Inicializa a aplicação
    carregarDados();
});