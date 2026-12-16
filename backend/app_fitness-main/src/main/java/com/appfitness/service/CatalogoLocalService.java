package com.appfitness.service;

import java.io.IOException;
import java.io.InputStream;
import java.text.Normalizer;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import com.appfitness.dto.externo.ExercicioExternoDTO;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import jakarta.annotation.PostConstruct;

/**
 * Combina o catálogo JSON embarcado no jar, já em português e com GIF de
 * demonstração, com os resultados da API Ninjas quando {@code NINJAS_API_KEY}
 * está configurada. O catálogo local continua disponível como base e fallback.
 *
 * O arquivo é lido e parseado uma única vez na inicialização
 * ({@link PostConstruct}) e mantido em memória; requisições subsequentes só
 * filtram a lista já carregada com Streams; a API externa só é consultada
 * quando há chave configurada.
 */
@Service
public class CatalogoLocalService {

    private static final Logger LOGGER = LoggerFactory.getLogger(CatalogoLocalService.class);
    // Este é o catálogo completo presente no projeto. O exercicios.json atual
    // é uma amostra antiga com apenas 19 itens e deixa vários filtros vazios.
    private static final String CAMINHO_ARQUIVO = "data/catalogo_exercicios_completo.json";
    private static final Map<String, String> ALIASES_MUSCULARES = Map.ofEntries(
            Map.entry("pectorals", "chest"), Map.entry("peitoral", "chest"),
            Map.entry("quads", "quadriceps"), Map.entry("pernas", "quadriceps"), Map.entry("legs", "quadriceps"),
            Map.entry("posterior", "hamstrings"), Map.entry("femoral", "hamstrings"),
            Map.entry("posterior de coxa", "hamstrings"),
            Map.entry("gluteo", "glutes"), Map.entry("gluteos", "glutes"),
            Map.entry("panturrilha", "calves"), Map.entry("panturrilhas", "calves"),
            Map.entry("lats", "back"), Map.entry("delts", "shoulders"), Map.entry("abs", "core")
    );

    private final ObjectMapper objectMapper;
    private final ApiNinjasExercicioService apiNinjasExercicioService;
    private List<ExercicioExternoDTO> catalogoCompleto = List.of();

    public CatalogoLocalService() {
        this(null);
    }

    @Autowired
    public CatalogoLocalService(ApiNinjasExercicioService apiNinjasExercicioService) {
        // Mesmo padrão do GeminiVisionService: instanciamos nosso próprio
        // ObjectMapper (Jackson 2 clássico) em vez de depender de injeção,
        // já que o Spring Boot 4 só auto-configura o ObjectMapper da nova
        // stack Jackson 3 como bean.
        this.objectMapper = new ObjectMapper();
        this.apiNinjasExercicioService = apiNinjasExercicioService;
    }

    @PostConstruct
    void carregarCatalogo() {
        try (InputStream entrada = new ClassPathResource(CAMINHO_ARQUIVO).getInputStream()) {
            catalogoCompleto = objectMapper.readValue(entrada, new TypeReference<List<ExercicioExternoDTO>>() {});
            LOGGER.info("Catálogo local de exercícios carregado: {} exercício(s).", catalogoCompleto.size());
        } catch (IOException exception) {
            // Falha aqui é sempre um erro de empacotamento/deploy (arquivo
            // ausente ou JSON inválido no jar), não uma falha transitória de
            // rede — por isso propaga e derruba o boot em vez de degradar
            // silenciosamente para uma lista vazia, o que esconderia o
            // problema até alguém notar o catálogo sempre vazio em produção.
            throw new IllegalStateException(
                    "Não foi possível carregar o catálogo local de exercícios (" + CAMINHO_ARQUIVO + ").",
                    exception
            );
        }
    }

    /**
     * Filtra o catálogo já carregado em memória pelo grupo muscular. Retorna
     * instantaneamente — nenhuma chamada de rede, nenhum I/O de disco.
     *
     * Nenhum resultado para o músculo pedido NÃO é um erro (o mock só cobre
     * 4 grupos musculares) — devolve lista vazia com 200, e o frontend trata
     * isso como "nenhum exercício encontrado" em vez de um banner de falha.
     */
    public List<ExercicioExternoDTO> buscarExerciciosPorMusculo(String musculo) {
        return buscarExerciciosPorMusculo(musculo, null, null, null);
    }

    public List<ExercicioExternoDTO> buscarExerciciosPorMusculo(String musculo, String nome,
                                                                 String equipamento, String dificuldade) {
        if (musculo == null || musculo.isBlank()) {
            throw new IllegalArgumentException("O músculo consultado é obrigatório.");
        }

        String valorRecebido = normalizarMusculo(musculo);
        String musculoNormalizado = ALIASES_MUSCULARES.getOrDefault(valorRecebido, valorRecebido);

        List<ExercicioExternoDTO> locais = catalogoCompleto.stream()
                .filter(exercicio -> musculoNormalizado.equals(
                        exercicio.muscle() == null ? null : exercicio.muscle().trim().toLowerCase(Locale.ROOT)))
                .toList();

        String musculoApi = switch (musculoNormalizado) {
            case "legs" -> "quadriceps";
            case "back" -> "lats";
            case "core" -> "abdominals";
            default -> musculoNormalizado;
        };
        List<ExercicioExternoDTO> externos = apiNinjasExercicioService == null
                ? List.of()
                : apiNinjasExercicioService.buscar(musculoApi, nome, equipamento, dificuldade);

        Map<String, ExercicioExternoDTO> unicosPorNome = new LinkedHashMap<>();
        externos.forEach(exercicio -> unicosPorNome.putIfAbsent(chaveNome(exercicio.name()), exercicio));
        locais.forEach(exercicio -> unicosPorNome.putIfAbsent(chaveNome(exercicio.name()), exercicio));
        return List.copyOf(unicosPorNome.values());
    }

    private String chaveNome(String nome) {
        return normalizarTexto(nome == null ? "" : nome).replaceAll("[^a-z0-9]+", " ").trim();
    }

    private String normalizarTexto(String valor) {
        return Normalizer.normalize(valor, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT);
    }

    private String normalizarMusculo(String musculo) {
        return Normalizer.normalize(musculo, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .trim()
                .toLowerCase(Locale.ROOT)
                .replaceAll("[_-]+", " ")
                .replaceAll("\\s+", " ");
    }
}
