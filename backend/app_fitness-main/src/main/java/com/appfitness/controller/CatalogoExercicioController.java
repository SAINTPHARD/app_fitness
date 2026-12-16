package com.appfitness.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.appfitness.dto.externo.ExercicioExternoDTO;
import com.appfitness.service.CatalogoLocalService;

/**
 * Classe de controlador para gerenciar o catálogo de exercícios.
 * Responsabilidade: fornecer endpoints para operações relacionadas ao catálogo de exercícios.
 * Objetivo : Expor uma rota (ex: /api/catalogo-exercicios/...) para o nosso próprio Frontend (React) chamar.
 *
 * Fonte dos dados: catálogo local e, quando configurada a chave do servidor,
 * resultados complementares da API Ninjas. A chave nunca é repassada ao cliente.
 */
@RestController
@RequestMapping("/api/catalogo-exercicios")
public class CatalogoExercicioController {

	private final CatalogoLocalService catalogoLocalService;

	public CatalogoExercicioController(CatalogoLocalService catalogoLocalService) {
		this.catalogoLocalService = catalogoLocalService;
	}

	/**
	 * Endpoint para buscar exercícios por músculo.
	 * ex:
	 * GET http://localhost:8080/api/catalogo-exercicios/musculo/biceps
	 */
	@GetMapping("/musculo/{musculo}")
	public ResponseEntity<List<ExercicioExternoDTO>> buscarExerciciosPorMusculo(
			@PathVariable String musculo,
			@RequestParam(required = false) String name,
			@RequestParam(required = false) String equipment,
			@RequestParam(required = false) String difficulty) {
		List<ExercicioExternoDTO> exercicios = name == null && equipment == null && difficulty == null
				? catalogoLocalService.buscarExerciciosPorMusculo(musculo)
				: catalogoLocalService.buscarExerciciosPorMusculo(musculo, name, equipment, difficulty);
		return ResponseEntity.ok(exercicios);
	}

	/** Mantém a chamada direta usada pelo código existente e pelos adaptadores do controller. */
	public ResponseEntity<List<ExercicioExternoDTO>> buscarExerciciosPorMusculo(String musculo) {
		return buscarExerciciosPorMusculo(musculo, null, null, null);
	}

}
