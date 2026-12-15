namespace Overcooked.API.Dtos.Responses;

/// <summary>
/// 食谱步骤DTO
/// </summary>
public class RecipeStepDto
{
    public int StepNumber { get; set; }
    public string Description { get; set; } = string.Empty;
    public int? StepMinutes { get; set; }
}

