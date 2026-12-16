package com.appfitness.service;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.util.UriBuilder;

import com.appfitness.dto.externo.ExercicioExternoDTO;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

/**
 * Ponte server-side para o API Ninjas. A chave nunca é enviada ao aplicativo;
 * sem chave ou se o provedor falhar, o catálogo local continua disponível.
 */
@Service
public class ApiNinjasExercicioService {

    private static final Logger LOGGER = LoggerFactory.getLogger(ApiNinjasExercicioService.class);
    private static final Duration TIMEOUT = Duration.ofSeconds(8);
    private static final Set<String> MUSCULOS_SUPORTADOS = Set.of(
            "abdominals", "abductors", "adductors", "biceps", "calves", "chest", "forearms",
            "glutes", "hamstrings", "lats", "lower_back", "middle_back", "neck", "quadriceps",
            "traps", "triceps"
    );

    private final String apiKey;
    private final WebClient webClient;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public ApiNinjasExercicioService(@Value("${exercises.api-ninjas.key:}") String apiKey) {
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.webClient = WebClient.builder().baseUrl("https://api.api-ninjas.com").build();
    }

    public List<ExercicioExternoDTO> buscar(String musculo, String nome, String equipamento, String dificuldade) {
        if (apiKey.isBlank() || musculo == null || !MUSCULOS_SUPORTADOS.contains(musculo)) return List.of();

        try {
            String resposta = webClient.get()
                    .uri(uriBuilder -> {
                        UriBuilder uri = uriBuilder.path("/v1/exercises").queryParam("muscle", limitar(musculo, 40));
                        adicionarSePreenchido(uri, "name", nome, 80);
                        adicionarSePreenchido(uri, "equipments", equipamento, 80);
                        adicionarSePreenchido(uri, "difficulty", normalizarDificuldade(dificuldade), 20);
                        return uri.build();
                    })
                    .header("X-Api-Key", apiKey)
                    .retrieve()
                    .bodyToMono(String.class)
                    .block(TIMEOUT);

            if (resposta == null || resposta.isBlank()) return List.of();
            JsonNode raiz = objectMapper.readTree(resposta);
            if (!raiz.isArray()) return List.of();

            List<ExercicioExternoDTO> resultado = new ArrayList<>();
            for (JsonNode item : raiz) {
                String nomeExercicio = texto(item, "name");
                if (nomeExercicio.isBlank()) continue;

                String instrucoes = texto(item, "instructions");
                String seguranca = texto(item, "safety_info");
                if (!seguranca.isBlank()) instrucoes += "\n\nSegurança: " + seguranca;

                resultado.add(new ExercicioExternoDTO(
                        nomeExercicio,
                        texto(item, "type"),
                        texto(item, "muscle"),
                        listaTexto(item.path("equipments")),
                        texto(item, "difficulty").toLowerCase(Locale.ROOT),
                        instrucoes,
                        null
                ));
            }
            return resultado;
        } catch (Exception exception) {
            LOGGER.warn("API Ninjas indisponível; a busca seguirá com o catálogo local: {}", exception.getMessage());
            return List.of();
        }
    }

    private static void adicionarSePreenchido(UriBuilder uri, String nome, String valor, int limite) {
        String limpo = limitar(valor, limite);
        if (!limpo.isBlank()) uri.queryParam(nome, limpo);
    }

    private static String limitar(String valor, int limite) {
        if (valor == null) return "";
        String limpo = valor.trim();
        return limpo.length() <= limite ? limpo : limpo.substring(0, limite);
    }

    private static String normalizarDificuldade(String dificuldade) {
        if (dificuldade == null || dificuldade.isBlank() || dificuldade.equalsIgnoreCase("all")) return "";
        return dificuldade.equalsIgnoreCase("advanced") ? "expert" : dificuldade.trim().toLowerCase(Locale.ROOT);
    }

    private static String texto(JsonNode objeto, String campo) {
        JsonNode valor = objeto.path(campo);
        return valor.isTextual() ? valor.asText().trim() : "";
    }

    private static String listaTexto(JsonNode valores) {
        if (!valores.isArray()) return "";
        List<String> itens = new ArrayList<>();
        valores.forEach(valor -> {
            if (valor.isTextual() && !valor.asText().isBlank()) itens.add(valor.asText().trim());
        });
        return itens.stream().collect(Collectors.joining(", "));
    }
}
