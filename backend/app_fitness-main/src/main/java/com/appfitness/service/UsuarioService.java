package com.appfitness.service;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Base64;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import com.appfitness.model.entity.Usuario;
import com.appfitness.repository.UsuarioRepository;
import com.appfitness.dto.usuario.MetasUsuarioDTO;
import com.appfitness.dto.usuario.UsuarioRequestDTO;
import com.appfitness.dto.usuario.UsuarioResponseDTO;
import com.appfitness.exception.AcessoNegadoException;

/**
 * Camada de serviço responsável pelas regras de negócio e atualização dos dados do usuário.
 */
@Service
public class UsuarioService {

    private static final long TAMANHO_MAXIMO_FOTO_PERFIL = 1_572_864L;
    private static final int DIMENSAO_MAXIMA_FOTO_PERFIL = 4_000;

    private final UsuarioRepository repository;
    private final PasswordEncoder passwordEncoder;

    public UsuarioService(UsuarioRepository repository, PasswordEncoder passwordEncoder) {
        this.repository = repository;
        this.passwordEncoder = passwordEncoder;
    }

    // =====================================================
    // CREATE
    // =====================================================
    @Transactional
    public UsuarioResponseDTO salvar(UsuarioRequestDTO dados) {
        Usuario usuario = new Usuario();
        usuario.setNome(dados.getNome().trim());
        usuario.setEmail(dados.getEmail().trim().toLowerCase(Locale.ROOT));
        usuario.setSenha(passwordEncoder.encode(dados.getSenha()));
        usuario.setIdade(dados.getIdade());
        usuario.setPeso(dados.getPeso());
        usuario.setAltura(dados.getAltura());
        usuario.setObjetivo(dados.getObjetivo());

        if (dados.getSexo() != null && !dados.getSexo().isBlank()) {
            usuario.setSexo(dados.getSexo().trim().toUpperCase(Locale.ROOT).charAt(0));
        }

        return paraResponseDTO(repository.save(usuario));
    }

    // =====================================================
    // READ ALL
    // =====================================================
    @Transactional(readOnly = true)
    public List<Usuario> listarTodos() {
        return repository.findAll();
    }

    // =====================================================
    // READ BY ID
    // =====================================================
    @Transactional(readOnly = true)
    public Usuario buscarPorId(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Usuário não encontrado com ID: " + id));
    }

    // =====================================================
    // UPDATE (Com proteção contra sobrescrever valores com null)
    // =====================================================
    @Transactional
    public Usuario atualizar(Long id, Usuario dadosNovos) {
        Usuario usuarioExistente = buscarPorId(id);

        if (dadosNovos.getNome() != null && !dadosNovos.getNome().isBlank()) {
            usuarioExistente.setNome(dadosNovos.getNome().trim());
        }

     // Atualização de métricas corporais (peso, altura, idade, sexo e objetivo)
        if (dadosNovos.getPeso() != null) {
            usuarioExistente.setPeso(dadosNovos.getPeso());
        }
        if (dadosNovos.getAltura() != null) {
            usuarioExistente.setAltura(dadosNovos.getAltura());
        }
        if (dadosNovos.getIdade() != null) {
            usuarioExistente.setIdade(dadosNovos.getIdade());
        }
        // Adicionado para garantir que o sexo preenchido no onboarding seja salvo
        if (dadosNovos.getSexo() != null) {
            usuarioExistente.setSexo(dadosNovos.getSexo());
        }
        if (dadosNovos.getObjetivo() != null) {
            usuarioExistente.setObjetivo(dadosNovos.getObjetivo());
        }
        // Senha nunca é alterada pelo endpoint genérico de perfil. Use
        // alterarSenha(), que exige reautenticação com a senha atual.

        return repository.save(usuarioExistente);
    }

    @Transactional(readOnly = true)
    public MetasUsuarioDTO buscarMetas(Long id) {
        return paraMetasDTO(buscarPorId(id));
    }

    @Transactional
    public MetasUsuarioDTO atualizarMetas(Long id, MetasUsuarioDTO metas) {
        Usuario usuario = buscarPorId(id);
        usuario.setMetaCalorias(metas.getCalorias());
        usuario.setMetaProteinas(metas.getProteinas());
        usuario.setMetaCarboidratos(metas.getCarboidratos());
        usuario.setMetaGorduras(metas.getGorduras());
        usuario.setMetaAguaMl(metas.getAguaMl());
        return paraMetasDTO(repository.save(usuario));
    }

    @Transactional(readOnly = true)
    public String buscarFotoPerfil(Long id) {
        return buscarPorId(id).getFotoPerfilSrc();
    }

    @Transactional
    public void salvarFotoPerfil(Long id, MultipartFile foto) {
        FotoPerfil fotoValidada = validarFotoPerfil(foto);

        Usuario usuario = buscarPorId(id);
        usuario.setFotoPerfilSrc("data:" + fotoValidada.tipo() + ";base64," + Base64.getEncoder().encodeToString(fotoValidada.bytes()));
        repository.save(usuario);
    }

    @Transactional
    public void removerFotoPerfil(Long id) {
        Usuario usuario = buscarPorId(id);
        usuario.setFotoPerfilSrc(null);
        repository.save(usuario);
    }

    private FotoPerfil validarFotoPerfil(MultipartFile foto) {
        if (foto == null || foto.isEmpty()) {
            throw new IllegalArgumentException("Selecione uma foto de perfil.");
        }
        if (foto.getSize() > TAMANHO_MAXIMO_FOTO_PERFIL) {
            throw new IllegalArgumentException("A foto de perfil deve ter no máximo 1,5 MB.");
        }

        String tipo = foto.getContentType();
        if (!"image/jpeg".equalsIgnoreCase(tipo) && !"image/png".equalsIgnoreCase(tipo)) {
            throw new IllegalArgumentException("A foto deve estar no formato JPEG ou PNG.");
        }

        final byte[] bytes;
        try {
            bytes = foto.getBytes();
        } catch (IOException erro) {
            throw new IllegalArgumentException("Não foi possível ler a foto enviada.", erro);
        }
        validarConteudoImagem(bytes, tipo);
        return new FotoPerfil(tipo.toLowerCase(Locale.ROOT), bytes);
    }

    private void validarConteudoImagem(byte[] bytes, String tipo) {
        try (ImageInputStream entrada = ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))) {
            Iterator<ImageReader> leitores = ImageIO.getImageReaders(entrada);
            if (!leitores.hasNext()) {
                throw new IllegalArgumentException("O arquivo enviado não contém uma imagem válida.");
            }

            ImageReader leitor = leitores.next();
            try {
                leitor.setInput(entrada, true, true);
                String formato = leitor.getFormatName();
                boolean formatoCompativel = "image/jpeg".equalsIgnoreCase(tipo)
                        ? "JPEG".equalsIgnoreCase(formato)
                        : "PNG".equalsIgnoreCase(formato);
                int largura = leitor.getWidth(0);
                int altura = leitor.getHeight(0);
                if (!formatoCompativel || largura < 1 || altura < 1
                        || largura > DIMENSAO_MAXIMA_FOTO_PERFIL || altura > DIMENSAO_MAXIMA_FOTO_PERFIL
                        || (long) largura * altura > 16_000_000L) {
                    throw new IllegalArgumentException("A imagem deve ser JPEG ou PNG e ter até 4.000 × 4.000 pixels.");
                }
                leitor.read(0);
            } finally {
                leitor.dispose();
            }
        } catch (IOException erro) {
            throw new IllegalArgumentException("O arquivo enviado não contém uma imagem válida.", erro);
        }
    }

    private record FotoPerfil(String tipo, byte[] bytes) {}

    private MetasUsuarioDTO paraMetasDTO(Usuario usuario) {
        MetasUsuarioDTO dto = new MetasUsuarioDTO();
        dto.setCalorias(usuario.getMetaCalorias());
        dto.setProteinas(usuario.getMetaProteinas());
        dto.setCarboidratos(usuario.getMetaCarboidratos());
        dto.setGorduras(usuario.getMetaGorduras());
        dto.setAguaMl(usuario.getMetaAguaMl());
        return dto;
    }

    private UsuarioResponseDTO paraResponseDTO(Usuario usuario) {
        Character sexo = usuario.getSexo();

        return new UsuarioResponseDTO(
                usuario.getId(),
                usuario.getNome(),
                usuario.getEmail(),
                usuario.getIdade(),
                usuario.getPeso(),
                usuario.getAltura(),
                sexo != null ? sexo.toString() : null,
                usuario.getObjetivo()
        );
    }

    // =====================================================
    // DELETE
    // =====================================================
    @Transactional
    public void deletar(Long id) {
        Usuario usuario = buscarPorId(id);
        repository.delete(usuario);
    }

    @Transactional
    public void alterarSenha(Long id, String senhaAtual, String novaSenha) {
        Usuario usuario = buscarPorId(id);
        validarSenhaAtual(usuario, senhaAtual);
        if (novaSenha == null || novaSenha.length() < 8 || novaSenha.length() > 72) {
            throw new IllegalArgumentException("A nova senha deve ter entre 8 e 72 caracteres.");
        }
        if (passwordEncoder.matches(novaSenha, usuario.getSenha())) {
            throw new IllegalArgumentException("A nova senha deve ser diferente da senha atual.");
        }
        usuario.setSenha(passwordEncoder.encode(novaSenha));
        repository.save(usuario);
    }

    @Transactional
    public void excluirContaComConfirmacao(Long id, String senhaAtual, String confirmacao) {
        Usuario usuario = buscarPorId(id);
        validarSenhaAtual(usuario, senhaAtual);
        if (!"EXCLUIR MINHA CONTA".equals(confirmacao)) {
            throw new IllegalArgumentException("Digite EXCLUIR MINHA CONTA para confirmar.");
        }
        repository.delete(usuario);
    }

    private void validarSenhaAtual(Usuario usuario, String senhaAtual) {
        if (senhaAtual == null || !passwordEncoder.matches(senhaAtual, usuario.getSenha())) {
            throw new AcessoNegadoException("Senha atual incorreta.");
        }
    }
}
