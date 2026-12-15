namespace Overcooked.API.Dtos.Responses;

/// <summary>
/// 食谱食材DTO
/// </summary>
public class RecipeIngredientDto
{
    public string Name { get; set; } = string.Empty;
    public decimal Quantity { get; set; }
    public string? Unit { get; set; }
}

