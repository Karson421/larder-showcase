namespace Overcooked.API.Dtos.Requests;

/// <summary>
/// 创建Recipe的请求DTO
/// 定义客户端创建Recipe时需要提供的数据
/// </summary>
public class CreateRecipeRequest
{
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int? Servings { get; set; }
    public int? TotalTime { get; set; }
    public int? Difficulty { get; set; }
    public decimal? TotalCalories { get; set; }
    public string? ImageUri { get; set; }
    public List<CreateRecipeIngredientRequest> Ingredients { get; set; } = new();
    public List<CreateRecipeStepRequest> Steps { get; set; } = new();
}

/// <summary>
/// 创建Recipe食材的请求DTO
/// </summary>
public class CreateRecipeIngredientRequest
{
    public string Name { get; set; } = string.Empty;
    public decimal Quantity { get; set; }
    public string? Unit { get; set; }
}

/// <summary>
/// 创建Recipe步骤的请求DTO
/// </summary>
public class CreateRecipeStepRequest
{
    public int StepNumber { get; set; }
    public string? Description { get; set; }
    public int? StepMinutes { get; set; }
}

