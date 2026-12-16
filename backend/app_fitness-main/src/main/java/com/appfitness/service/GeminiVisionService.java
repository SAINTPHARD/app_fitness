package com.appfitness.service;

import java.net.URI;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.beans.factory.annotation.Value;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.reactive.function.client.WebClientResponseException;

import com.appfitness.dto.AlimentoAnaliseDTO;
import com.appfitness.dto.alimento.AlimentoBuscaResponseDTO;
import com.appfitness.exception.ErroAnaliseImagemException;
import com.appfitness.exception.NenhumAlimentoReconhecidoException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
/**
 * Serviço responsável por interagir com a API Gemini para:
 * 1) análise de imagens de refeições (Gemini Vision) e
 * 2) busca de macronutrientes por texto livre, atuando como uma "food
 *    database" inteligente sem depender de uma API de nutrição terceira
 *    (Edamam/FatSecret) — ver {@link #buscarMacrosPorTexto(String)}.
 * @Service: Indica que esta classe é um serviço Spring, permitindo que seja injetada em outros componentes.
 */
@Service
public class GeminiVisionService {

    private static final String BASE_URL = "https://generativelanguage.googleapis.com";
    private static final String MODELO_GEMINI_PADRAO = "gemini-3.5-flash-lite";
    private static final Logger LOGGER = LoggerFactory.getLogger(GeminiVisionService.class);
    private static final Duration TIMEOUT_GEMINI = Duration.ofSeconds(45);
    private static final long MAX_TAMANHO_IMAGEM_BYTES = 10L * 1024 * 1024;
    private static final Set<String> TIPOS_IMAGEM_ACEITOS = Set.of("image/jpeg", "image/png", "image/webp");
    // O modelo pode ser substituído pela configuração GEMINI_MODEL.
    @Value("${gemini.model:gemini-3.5-flash-lite}")
    private String modeloGemini;

	// Chave de API do Gemini Vision, injetada a partir do application.properties ou application.yml
    @Value("${gemini.api.key:}")
    private String apiKey;

    // Injetando dependências do WebClient e ObjectMapper para chamadas HTTP e manipulação de JSON
    private final WebClient webClient;
    private final ObjectMapper objectMapper;

    // CORREÇÃO: o Spring Boot 4 passou a auto-configurar o ObjectMapper da
    // nova stack Jackson 3 (`tools.jackson.databind.ObjectMapper`), não mais
    // um bean injetável do Jackson 2 clássico (`com.fasterxml.jackson.databind
    // .ObjectMapper`) que este service usa — o Jackson 2 continua no
    // classpath só como dependência transitiva do `java-jwt`, sem virar bean.
    // Por isso o container falhava com "No qualifying bean of type
    // ObjectMapper". Instanciamos a nossa própria (mesmo padrão já usado em
    // `JwtAuthenticationEntryPoint`) em vez de depender de injeção aqui.
    public GeminiVisionService() {
        this(WebClient.builder().baseUrl(BASE_URL).build(), new ObjectMapper());
    }

    GeminiVisionService(WebClient webClient, ObjectMapper objectMapper) {
        this.webClient = webClient;
        this.objectMapper = objectMapper;
    }

    public List<AlimentoAnaliseDTO> analisarFotoPrato(MultipartFile foto) {
        // Validação preventiva de foto
        if (foto == null || foto.isEmpty()) {
            throw new IllegalArgumentException("O arquivo de foto fornecido está vazio ou é inválido.");
        }
        if (foto.getSize() > MAX_TAMANHO_IMAGEM_BYTES) {
            throw new IllegalArgumentException("A imagem não pode exceder 10 MB.");
        }
        String mimeType = foto.getContentType() == null
                ? ""
                : foto.getContentType().split(";", 2)[0].trim().toLowerCase(java.util.Locale.ROOT);
        if (!TIPOS_IMAGEM_ACEITOS.contains(mimeType)) {
            throw new IllegalArgumentException("Envie uma imagem JPEG, PNG ou WebP.");
        }

        try {
            // 1. Converte o arquivo recebido para String Base64
            String base64Image = Base64.getEncoder().encodeToString(foto.getBytes());

            // 2. Instruções explícitas para preservar os alimentos visíveis,
            // mesmo que a porção seja aproximada ou parte do prato esteja cortada.
            String promptText = """
                Analise a imagem de uma refeição e identifique cada alimento visível no prato.
                Mesmo que o prato esteja parcialmente cortado ou a porção seja aproximada,
                use o nome mais específico que conseguir; se necessário, use um nome genérico
                (por exemplo, "carne grelhada"). Não omita comida visível e não retorne uma
                lista vazia se houver qualquer alimento identificável.
                Estime a porção em gramas para sólidos e mililitros para líquidos. Calcule
                os nutrientes para essa porção, usando valores plausíveis de tabela nutricional.
                Responda somente com um array JSON, com um objeto por alimento e estes campos:
                [
                  {
                    "nome": "Arroz Branco",
                    "quantidade": "150g",
                    "calorias": 195.0,
                    "proteina": 4.0,
                    "carboidratos": 42.0,
                    "gordura": 0.5
                  }
                ]
                Retorne [] somente se realmente não houver alimento visível na imagem.
                """;

            // 3. Monta o corpo da requisição REST
            Map<String, Object> requestBody = Map.of(
                "contents", List.of(
                    Map.of("parts", List.of(
                        Map.of("text", promptText),
                        Map.of("inlineData", Map.of(
                            "mimeType", mimeType,
                            "data", base64Image
                        ))
                    ))
                ),
                "generationConfig", Map.of("responseMimeType", "application/json")
            );

            // 4. Dispara a chamada HTTP para o modelo configurado via WebClient
            String rawResponse = executarGenerateContent(requestBody);

            // 5. Extrai e valida o texto JSON interno da resposta envelope do Gemini
            JsonNode rootNode = objectMapper.readTree(rawResponse);
            JsonNode candidatesNode = rootNode.path("candidates");

            if (!candidatesNode.isArray() || candidatesNode.isEmpty()) {
                throw new RuntimeException("A IA do Gemini não retornou nenhum resultado para esta imagem.");
            }

            String jsonContent = candidatesNode.get(0)
                    .path("content").path("parts").get(0)
                    .path("text").asText();

            // 6. Converte o JSON em uma lista de AlimentoAnaliseDTO. Apesar
            // de responseMimeType, alguns modelos ainda envolvem o JSON em
            // cercas Markdown ou texto adicional.
            List<AlimentoAnaliseDTO> alimentos = objectMapper.readValue(limparRespostaJson(jsonContent),
                    new TypeReference<List<AlimentoAnaliseDTO>>() {});
            if (alimentos == null || alimentos.stream().anyMatch(alimento -> alimento == null
                    || alimento.nome() == null || alimento.nome().isBlank())) {
                throw new IllegalStateException("A resposta do Gemini não contém alimentos válidos.");
            }
            if (alimentos.isEmpty()) {
                throw new NenhumAlimentoReconhecidoException();
            }
            return alimentos;

        } catch (NenhumAlimentoReconhecidoException e) {
            throw e;
        } catch (Exception e) {
            // Não disfarça indisponibilidade da IA como uma análise bem-sucedida
            // sem alimentos. O controller advice traduz a falha para HTTP 502.
            if (e instanceof WebClientResponseException resposta) {
                LOGGER.warn("Falha na análise de imagem do Gemini (HTTP {})", resposta.getStatusCode().value());
            } else {
                LOGGER.warn("Falha na análise de imagem do Gemini ({})", e.getClass().getSimpleName());
            }
            throw new ErroAnaliseImagemException("Não foi possível analisar a foto do prato.", e);
        }
    }

    /**
     * Busca alimentos e seus macronutrientes a partir de um texto livre (ex:
     * "100g de frango e 2 ovos"), usando o Gemini como uma food database
     * inteligente — sem depender de Edamam/FatSecret. O prompt instrui a IA
     * a agir como uma tabela nutricional rigorosa (TACO/USDA), respondendo
     * SÓ com o array JSON dos alimentos reconhecidos no texto.
     */
    public List<AlimentoBuscaResponseDTO> buscarMacrosPorTexto(String busca) {
        if (busca == null || busca.isBlank()) {
            throw new IllegalArgumentException("O texto de busca é obrigatório.");
        }

        try {
            // Prompt restrito: a IA age como consulta a uma tabela
            // nutricional, não como um chat — sem alimentos extras, sem
            // texto fora do JSON, sem arredondar valores de forma imprecisa.
            String promptText = """
                    Você é uma base de dados de tabelas nutricionais (referência TACO/USDA) rigorosa e determinística.
                    Receba um texto descrevendo alimentos e porções e devolva APENAS um array JSON
                    com os alimentos identificados e seus macronutrientes matematicamente corretos
                    para a porção informada (ou para 100g, se nenhuma porção for especificada).

                    Regras obrigatórias:
                    - Devolva SOMENTE o array JSON, sem texto, comentários ou Markdown ao redor.
                    - Um item por alimento reconhecido no texto; ignore o que não for alimento.
                    - Cada item deve conter exatamente estes campos: nome, porcao, calorias, proteinas, carboidratos, gorduras.
                    - "porcao" reflete a quantidade do texto de entrada (ex: "100g", "2 unidades").
                    - Reconheça g, kg, ml, ml., mililitro(s), l, litro(s), copo(s) e unidade(s).
                    - Preserve no campo "porcao" a unidade de volume informada: nunca transforme ml ou l em g.
                    - Para cálculos, converta 1l em 1000ml e considere 1 copo = 250ml, salvo quantidade explícita.
                    - Use a densidade específica quando conhecida (ex.: leite ~1,03g/ml; óleos ~0,92g/ml).
                      Para sucos, água e bebidas aquosas sem densidade conhecida, use aproximadamente 1g/ml.
                    - Os nutrientes devem ser proporcionais ao volume pedido. Ex.: valores por 100ml multiplicados
                      por 2 para uma porção de 200ml.
                    - calorias, proteinas, carboidratos e gorduras são números (não strings), coerentes entre si
                      (aproximadamente calorias = proteinas*4 + carboidratos*4 + gorduras*9) e nunca negativos.
                    - Se o texto não descrever nenhum alimento reconhecível, devolva um array vazio: [].

                    Texto de entrada:
                    """ + busca;

            Map<String, Object> requestBody = Map.of(
                    "contents", List.of(Map.of(
                            "parts", List.of(Map.of("text", promptText))
                    )),
                    "generationConfig", Map.of(
                            "responseMimeType", "application/json",
                            "temperature", 0.1
                    )
            );

            String rawResponse = executarGenerateContent(requestBody);

            JsonNode rootNode = objectMapper.readTree(rawResponse);
            JsonNode candidatesNode = rootNode.path("candidates");

            if (!candidatesNode.isArray() || candidatesNode.isEmpty()) {
                throw new RuntimeException("A IA do Gemini não retornou nenhum resultado para esta busca.");
            }

            String jsonContent = candidatesNode.get(0)
                    .path("content").path("parts").get(0)
                    .path("text").asText();

            return objectMapper.readValue(limparRespostaJson(jsonContent),
                    new TypeReference<List<AlimentoBuscaResponseDTO>>() {});

        } catch (Exception e) {
            // Busca textual é um enriquecimento opcional. Timeout, cota,
            // indisponibilidade ou JSON inválido não podem derrubar o endpoint.
            LOGGER.warn("Fallback vazio na busca textual do Gemini: {}", e.getMessage());
            return List.of();
        }
    }

    /** Remove cercas Markdown e qualquer texto que envolva o array JSON. */
    static String limparRespostaJson(String resposta) {
        if (resposta == null || resposta.isBlank()) {
            throw new IllegalArgumentException("A resposta textual do Gemini está vazia.");
        }

        String limpa = resposta.trim()
                .replaceFirst("(?is)^```(?:json)?\\s*", "")
                .replaceFirst("(?is)\\s*```$", "")
                .trim();
        int inicioArray = limpa.indexOf('[');
        int fimArray = limpa.lastIndexOf(']');
        if (inicioArray < 0 || fimArray < inicioArray) {
            throw new IllegalArgumentException("A resposta do Gemini não contém um array JSON.");
        }
        return limpa.substring(inicioArray, fimArray + 1);
    }

    /**
     * Monta a URI absoluta e dispara o POST em generateContent — compartilhado
     * por {@link #analisarFotoPrato} e {@link #buscarMacrosPorTexto}.
     *
     * CORREÇÃO (404 Not Found): passar uma String para {@code .uri(String)}
     * pode reencodar o ':' da rota "modelo:generateContent" em "%3A" — a
     * Google responde 404 para essa rota inexistente. Construindo a URI final com
     * {@link URI#create(String)} e usando {@code .uri(URI)}, a string é
     * usada literalmente, sem reencodar.
     */
    private String executarGenerateContent(Map<String, Object> requestBody) {
        String chave = apiKey == null ? "" : apiKey.trim();
        if (chave.isBlank()) {
            throw new IllegalStateException("A variável GEMINI_API_KEY não foi configurada.");
        }
        String modeloConfigurado = modeloGemini == null || modeloGemini.isBlank()
                ? MODELO_GEMINI_PADRAO
                : modeloGemini.trim();
        String modelo = modeloConfigurado.toLowerCase(java.util.Locale.ROOT).startsWith("gemini-1.5-")
                ? MODELO_GEMINI_PADRAO
                : modeloConfigurado;
        if (!modelo.equals(modeloConfigurado)) {
            LOGGER.warn("Modelo Gemini 1.5 descontinuado na configuração; usando o modelo atual padrão.");
        }
        URI uri = URI.create(BASE_URL + "/v1beta/models/" + modelo + ":generateContent");

        return webClient.post()
                .uri(uri)
                // Header preferencial da Google AI Studio, mantido junto ao
                // "?key=" na URL para máxima compatibilidade.
                .header("x-goog-api-key", chave)
                .header("Content-Type", "application/json")
                .bodyValue(requestBody)
                .retrieve()
                .bodyToMono(String.class)
                .timeout(TIMEOUT_GEMINI)
                .block();
    }
}
