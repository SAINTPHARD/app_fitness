package com.appfitness.dto.externo;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/**
 * Formato comum para os exercícios locais e para os resultados da API Ninjas.
 * O campo {@code gifUrl} é preenchido pelo catálogo local quando há animação;
 * a API externa não fornece GIF nesse formato.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record ExercicioExternoDTO(
		String name,
		String type,
		String muscle,
		String equipment,
		String difficulty,
		String instructions,
		String gifUrl
) {}
