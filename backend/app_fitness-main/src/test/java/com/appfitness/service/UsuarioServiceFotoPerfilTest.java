package com.appfitness.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Optional;

import javax.imageio.ImageIO;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.appfitness.model.entity.Usuario;
import com.appfitness.repository.UsuarioRepository;

@ExtendWith(MockitoExtension.class)
class UsuarioServiceFotoPerfilTest {

    private static final long USUARIO_ID = 9L;

    @Mock UsuarioRepository repository;
    @Mock PasswordEncoder encoder;

    private UsuarioService service;
    private Usuario usuario;

    @BeforeEach
    void preparar() {
        service = new UsuarioService(repository, encoder);
        usuario = new Usuario();
        usuario.setId(USUARIO_ID);
        when(repository.findById(USUARIO_ID)).thenReturn(Optional.of(usuario));
    }

    @Test
    void salvaImagemJpegNoPerfilDoUsuarioAutenticado() throws IOException {
        MockMultipartFile foto = new MockMultipartFile("foto", "perfil.jpg", "image/jpeg", imagemJpeg());

        service.salvarFotoPerfil(USUARIO_ID, foto);

        assertThat(usuario.getFotoPerfilSrc()).startsWith("data:image/jpeg;base64,");
        verify(repository).save(usuario);
    }

    @Test
    void rejeitaArquivoVazio() {
        MockMultipartFile foto = new MockMultipartFile("foto", "perfil.jpg", "image/jpeg", new byte[0]);

        assertThatThrownBy(() -> service.salvarFotoPerfil(USUARIO_ID, foto))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Selecione uma foto");
        verify(repository, never()).save(usuario);
    }

    @Test
    void rejeitaArquivoAcimaDoLimite() {
        MockMultipartFile foto = new MockMultipartFile("foto", "perfil.jpg", "image/jpeg", new byte[1_572_865]);

        assertThatThrownBy(() -> service.salvarFotoPerfil(USUARIO_ID, foto))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("1,5 MB");
        verify(repository, never()).save(usuario);
    }

    @Test
    void rejeitaConteudoQueNaoEImagemMesmoComMimeDeImagem() {
        MockMultipartFile foto = new MockMultipartFile("foto", "perfil.jpg", "image/jpeg", "nao e imagem".getBytes());

        assertThatThrownBy(() -> service.salvarFotoPerfil(USUARIO_ID, foto))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("imagem válida");
        verify(repository, never()).save(usuario);
    }

    @Test
    void removeFotoAnteriorDoPerfil() {
        usuario.setFotoPerfilSrc("data:image/jpeg;base64,anterior");

        service.removerFotoPerfil(USUARIO_ID);

        assertThat(usuario.getFotoPerfilSrc()).isNull();
        verify(repository).save(usuario);
    }

    private byte[] imagemJpeg() throws IOException {
        BufferedImage imagem = new BufferedImage(2, 2, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream saida = new ByteArrayOutputStream();
        ImageIO.write(imagem, "jpeg", saida);
        return saida.toByteArray();
    }
}
