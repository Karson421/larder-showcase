namespace Overcooked.API.Dtos.Requests;

/// <summary>
/// 更新Recipe的请求DTO
/// 定义客户端更新Recipe时需要提供的数据
/// </summary>
public class UpdateRecipeRequest
{
    public string? Title { get; set; }
    public string? Description { get; set; }
    public int? Servings { get; set; }
    public int? TotalTime { get; set; }
    public int? Difficulty { get; set; }
    public decimal? TotalCalories { get; set; }
    public string? ImageUri { get; set; }
    public List<UpdateRecipeIngredientRequest>? Ingredients { get; set; }
    public List<UpdateRecipeStepRequest>? Steps { get; set; }
}

public class UpdateRecipeIngredientRequest
{
    public string Name { get; set; } = string.Empty;
    public decimal Quantity { get; set; }
    public string? Unit { get; set; }
}

public class UpdateRecipeStepRequest
{
    public int? StepNumber { get; set; }
    public string? Description { get; set; }
    public int? StepMinutes { get; set; }
}

