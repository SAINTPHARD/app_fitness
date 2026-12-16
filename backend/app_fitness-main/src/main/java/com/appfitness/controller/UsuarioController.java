package com.appfitness.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import com.appfitness.exception.AcessoNegadoException;
import com.appfitness.dto.usuario.MetasUsuarioDTO;
import com.appfitness.dto.usuario.AlterarSenhaDTO;
import com.appfitness.dto.usuario.ConfirmarExclusaoContaDTO;
import com.appfitness.dto.usuario.FotoPerfilResponseDTO;
import com.appfitness.dto.usuario.UsuarioRequestDTO;
import com.appfitness.dto.usuario.UsuarioResponseDTO;
import com.appfitness.model.entity.Usuario;
import com.appfitness.service.UsuarioService;

import jakarta.validation.Valid;

/**
 * Controlador REST para gerenciar usuários.
 * Responsável por expor os endpoints de cadastro, busca, atualização de perfil/métricas e exclusão.
 */
@RestController
@RequestMapping("/usuarios")
public class UsuarioController {

    private final UsuarioService usuarioService;

    // Injeção de dependência explícita via construtor (Padrão Sênior)
    public UsuarioController(UsuarioService usuarioService) {
        this.usuarioService = usuarioService;
    }

    /**
     * 1. Criar usuário (Cadastro)
     * URL: POST http://localhost:8080/usuarios
     */
    @PostMapping
    public ResponseEntity<UsuarioResponseDTO> criarUsuario(
            @Valid @RequestBody UsuarioRequestDTO usuario) {
        UsuarioResponseDTO novoUsuario = usuarioService.salvar(usuario);
        return ResponseEntity.status(HttpStatus.CREATED).body(novoUsuario);
    }

    /**
     * 3. Buscar usuário por ID (somente o próprio usuário autenticado — previne IDOR)
     * URL: GET http://localhost:8080/usuarios/{id}
     */
    @GetMapping("/{id}")
    public ResponseEntity<Usuario> buscarUsuarioPorId(@PathVariable Long id, Authentication authentication) {
        Usuario usuarioLogado = extrairUsuarioAutenticado(authentication);
        if (!usuarioLogado.getId().equals(id)) {
            throw new AcessoNegadoException("Você não tem permissão para acessar dados de outro usuário.");
        }
        return ResponseEntity.ok(usuarioService.buscarPorId(id));
    }

    /**
     * 3b. Buscar o usuário autenticado (a partir do token JWT)
     * URL: GET http://localhost:8080/usuarios/me
     */
    @GetMapping("/me")
    public ResponseEntity<Usuario> buscarUsuarioAutenticado(Authentication authentication) {
        Usuario usuarioLogado = extrairUsuarioAutenticado(authentication);
        return ResponseEntity.ok(usuarioService.buscarPorId(usuarioLogado.getId()));
    }

    @GetMapping("/me/foto")
    public ResponseEntity<FotoPerfilResponseDTO> buscarFotoPerfil(Authentication authentication) {
        Usuario usuarioLogado = extrairUsuarioAutenticado(authentication);
        String foto = usuarioService.buscarFotoPerfil(usuarioLogado.getId());
        if (foto == null || foto.isBlank()) {
            return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
        }
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(new FotoPerfilResponseDTO(foto));
    }

    @PutMapping(value = "/me/foto", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Void> salvarFotoPerfil(
            @RequestParam("foto") MultipartFile foto,
            Authentication authentication) {
        Usuario usuarioLogado = extrairUsuarioAutenticado(authentication);
        usuarioService.salvarFotoPerfil(usuarioLogado.getId(), foto);
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }

    @DeleteMapping("/me/foto")
    public ResponseEntity<Void> removerFotoPerfil(Authentication authentication) {
        Usuario usuarioLogado = extrairUsuarioAutenticado(authentication);
        usuarioService.removerFotoPerfil(usuarioLogado.getId());
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }

    /**
     * 4b. Atualizar perfil/métricas do próprio usuário autenticado (Usado no Onboarding e Perfil)
     * URL: PUT http://localhost:8080/usuarios/me
     */
    @PutMapping("/me")
    public ResponseEntity<Usuario> atualizarUsuarioAutenticado(
            Authentication authentication, 
            @RequestBody Usuario usuarioData) {
        Usuario usuarioLogado = extrairUsuarioAutenticado(authentication);
        Usuario usuarioAtualizado = usuarioService.atualizar(usuarioLogado.getId(), usuarioData);
        return ResponseEntity.ok(usuarioAtualizado);
    }

    /**
     * 4c. Endpoint explícito para atualizar métricas/onboarding do usuário logado
     * URL: PUT http://localhost:8080/usuarios/me/metricas
     */
    @PutMapping("/me/metricas")
    public ResponseEntity<Usuario> atualizarMetricasAutenticado(
            Authentication authentication, 
            @RequestBody Usuario metricas) {
        Usuario usuarioLogado = extrairUsuarioAutenticado(authentication);
        Usuario usuarioAtualizado = usuarioService.atualizar(usuarioLogado.getId(), metricas);
        return ResponseEntity.ok(usuarioAtualizado);
    }

    @GetMapping("/me/metas")
    public ResponseEntity<MetasUsuarioDTO> buscarMetasAutenticado(Authentication authentication) {
        Usuario usuarioLogado = extrairUsuarioAutenticado(authentication);
        return ResponseEntity.ok(usuarioService.buscarMetas(usuarioLogado.getId()));
    }

    @PutMapping("/me/metas")
    public ResponseEntity<MetasUsuarioDTO> atualizarMetasAutenticado(
            Authentication authentication,
            @Valid @RequestBody MetasUsuarioDTO metas) {
        Usuario usuarioLogado = extrairUsuarioAutenticado(authentication);
        return ResponseEntity.ok(usuarioService.atualizarMetas(usuarioLogado.getId(), metas));
    }

    /**
     * 4. Atualizar usuário por ID (somente o próprio usuário autenticado — previne IDOR)
     * URL: PUT http://localhost:8080/usuarios/{id}
     */
    @PutMapping("/{id}")
    public ResponseEntity<Usuario> atualizarUsuario(
            @PathVariable Long id,
            @RequestBody Usuario usuario,
            Authentication authentication) {
        Usuario usuarioLogado = extrairUsuarioAutenticado(authentication);
        if (!usuarioLogado.getId().equals(id)) {
            throw new AcessoNegadoException("Você não tem permissão para alterar dados de outro usuário.");
        }
        return ResponseEntity.ok(usuarioService.atualizar(id, usuario));
    }

    /**
     * 5. Deletar usuário por ID (somente o próprio usuário autenticado — previne IDOR)
     * URL: DELETE http://localhost:8080/usuarios/{id}
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deletarUsuario(@PathVariable Long id, @Valid @RequestBody ConfirmarExclusaoContaDTO confirmacao, Authentication authentication) {
        Usuario usuarioLogado = extrairUsuarioAutenticado(authentication);
        if (!usuarioLogado.getId().equals(id)) {
            throw new AcessoNegadoException("Você não tem permissão para excluir outro usuário.");
        }
        usuarioService.excluirContaComConfirmacao(id, confirmacao.senhaAtual(), confirmacao.confirmacao());
        return ResponseEntity.noContent().build(); // Retorna 204 No Content
    }

    @PutMapping("/me/senha")
    public ResponseEntity<Void> alterarSenha(@Valid @RequestBody AlterarSenhaDTO dados, Authentication authentication) {
        Usuario usuario = extrairUsuarioAutenticado(authentication);
        usuarioService.alterarSenha(usuario.getId(), dados.senhaAtual(), dados.novaSenha());
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/me")
    public ResponseEntity<Void> excluirConta(@Valid @RequestBody ConfirmarExclusaoContaDTO dados, Authentication authentication) {
        Usuario usuario = extrairUsuarioAutenticado(authentication);
        usuarioService.excluirContaComConfirmacao(usuario.getId(), dados.senhaAtual(), dados.confirmacao());
        return ResponseEntity.noContent().build();
    }

    /**
     * Método utilitário privado para extrair com segurança a entidade Usuario do contexto de autenticação.
     */
    private Usuario extrairUsuarioAutenticado(Authentication authentication) {
        if (authentication == null || !(authentication.getPrincipal() instanceof Usuario)) {
            throw new RuntimeException("Usuário não autenticado ou token inválido.");
        }
        return (Usuario) authentication.getPrincipal();
    }
}
