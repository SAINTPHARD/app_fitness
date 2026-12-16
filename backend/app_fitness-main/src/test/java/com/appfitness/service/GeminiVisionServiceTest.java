package com.appfitness.service;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.assertThat;

import java.util.concurrent.atomic.AtomicReference;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.reactive.function.client.ClientRequest;
import org.springframework.web.reactive.function.client.ClientResponse;
import org.springframework.web.reactive.function.client.ExchangeFunction;
import org.springframework.web.reactive.function.client.WebClient;
import org.junit.jupiter.api.Test;

import com.appfitness.exception.ErroAnaliseImagemException;
import com.appfitness.exception.NenhumAlimentoReconhecidoException;
import com.fasterxml.jackson.databind.ObjectMapper;

import reactor.core.publisher.Mono;

/**
 * Cobre validação de entrada, envio multimodal e falhas da análise de imagem.
 */
class GeminiVisionServiceTest {

    private static final String MODELO = "gemini-3.5-flash-lite";
    private static final String RESPOSTA_COM_ALIMENTO = """
            {"candidates":[{"content":{"parts":[{"text":"[{\\\"nome\\\":\\\"Arroz branco\\\",\\\"quantidade\\\":\\\"150g\\\",\\\"calorias\\\":195,\\\"proteina\\\":4,\\\"carboidratos\\\":42,\\\"gordura\\\":0.5}]"}]}}]}
            """;

    private record Fixture(GeminiVisionService service, AtomicReference<ClientRequest> request) {}

    private Fixture fixture(HttpStatus status, String body) {
        AtomicReference<ClientRequest> request = new AtomicReference<>();
        ExchangeFunction exchange = captured -> {
            request.set(captured);
            return Mono.just(ClientResponse.create(status)
                    .header(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                    .body(body)
                    .build());
        };
        GeminiVisionService service = new GeminiVisionService(
                WebClient.builder().exchangeFunction(exchange).build(), new ObjectMapper());
        ReflectionTestUtils.setField(service, "modeloGemini", MODELO);
        ReflectionTestUtils.setField(service, "apiKey", "test-key-never-used-outside-this-test");
        return new Fixture(service, request);
    }

    private MockMultipartFile foto(String contentType) {
        return new MockMultipartFile("foto", "prato.jpg", contentType, new byte[] { 1, 2, 3 });
    }

    @Test
    void deveRejeitarBuscaNula() {
        assertThatThrownBy(() -> new GeminiVisionService().buscarMacrosPorTexto(null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("obrigatório");
    }

    @Test
    void deveRejeitarBuscaEmBranco() {
        assertThatThrownBy(() -> new GeminiVisionService().buscarMacrosPorTexto("   "))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void deveAnalisarFotoEEnviarChaveSomenteNoHeader() {
        Fixture fixture = fixture(HttpStatus.OK, RESPOSTA_COM_ALIMENTO);

        assertThat(fixture.service().analisarFotoPrato(foto("image/jpeg; charset=binary")))
                .singleElement()
                .satisfies(alimento -> {
                    assertThat(alimento.nome()).isEqualTo("Arroz branco");
                    assertThat(alimento.quantidade()).isEqualTo("150g");
                    assertThat(alimento.calorias()).isEqualTo(195.0);
                    assertThat(alimento.proteina()).isEqualTo(4.0);
                });
        assertThat(fixture.request().get().url().getPath())
                .isEqualTo("/v1beta/models/" + MODELO + ":generateContent");
        assertThat(fixture.request().get().url().getQuery()).isNull();
        assertThat(fixture.request().get().headers().getFirst("x-goog-api-key"))
                .isEqualTo("test-key-never-used-outside-this-test");
    }

    @Test
    void deveSubstituirConfiguracaoLegadaDoGeminiAntesDaChamada() {
        Fixture fixture = fixture(HttpStatus.OK, RESPOSTA_COM_ALIMENTO);
        ReflectionTestUtils.setField(fixture.service(), "modeloGemini", "gemini-1.5-flash-latest");

        assertThat(fixture.service().analisarFotoPrato(foto("image/jpeg"))).hasSize(1);
        assertThat(fixture.request().get().url().getPath())
                .isEqualTo("/v1beta/models/" + MODELO + ":generateContent");
    }

    @Test
    void deveDistinguirPratoSemAlimentosDeFalhaDaIa() {
        Fixture fixture = fixture(HttpStatus.OK,
                "{\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"[]\"}]}}]}");

        assertThatThrownBy(() -> fixture.service().analisarFotoPrato(foto("image/jpeg")))
                .isInstanceOf(NenhumAlimentoReconhecidoException.class);
    }

    @Test
    void naoDeveConverterErroDoGeminiEmListaVazia() {
        Fixture fixture = fixture(HttpStatus.BAD_REQUEST, "{\"error\":{\"message\":\"invalid model\"}}");

        assertThatThrownBy(() -> fixture.service().analisarFotoPrato(foto("image/jpeg")))
                .isInstanceOf(ErroAnaliseImagemException.class);
    }

    @Test
    void deveRejeitarFotoVaziaOuFormatoNaoAceitoAntesDaChamadaExterna() {
        Fixture fixture = fixture(HttpStatus.OK, RESPOSTA_COM_ALIMENTO);
        MockMultipartFile vazia = new MockMultipartFile("foto", "prato.jpg", "image/jpeg", new byte[0]);

        assertThatThrownBy(() -> fixture.service().analisarFotoPrato(vazia))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> fixture.service().analisarFotoPrato(foto("application/pdf")))
                .isInstanceOf(IllegalArgumentException.class);
        assertThat(fixture.request().get()).isNull();
    }

    @Test
    void deveRemoverBlocoMarkdownDaRespostaJson() {
        String resposta = "```json\n[{\"nome\":\"Frango\"}]\n```";

        assertThat(GeminiVisionService.limparRespostaJson(resposta))
                .isEqualTo("[{\"nome\":\"Frango\"}]");
    }

    @Test
    void deveExtrairArrayMesmoComTextoAoRedor() {
        assertThat(GeminiVisionService.limparRespostaJson("Resultado: [] fim"))
                .isEqualTo("[]");
    }

    @Test
    void deveRejeitarRespostaSemArrayJson() {
        assertThatThrownBy(() -> GeminiVisionService.limparRespostaJson("```json\n{}\n```"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("array JSON");
    }
}
