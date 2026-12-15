namespace Overcooked.API.Dtos.Responses;

/// <summary>
/// 导入食谱的响应DTO
/// </summary>
public class ImportedRecipeResponseDto
{
    public string Id { get; set; } = string.Empty;
    public string UserId { get; set; } = string.Empty;
    public string SourceUrl { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int Servings { get; set; }
    public int? TotalTime { get; set; }
    public decimal? TotalCalories { get; set; }
    public string? ImageUri { get; set; }
    public int Difficulty { get; set; }
    public decimal Rating { get; set; }
    public bool IsFavorite { get; set; }
    public bool IsVerified { get; set; }
    public bool IsPromoted { get; set; }
    public int QualityScore { get; set; }
    public string ImportStatus { get; set; } = string.Empty;
    public string? ImportError { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    
    /// <summary>
    /// 食材列表
    /// </summary>
    public List<ImportedRecipeIngredientDto> Ingredients { get; set; } = new();
    
    /// <summary>
    /// 步骤列表
    /// </summary>
    public List<RecipeStepDto> Steps { get; set; } = new();
}

/// <summary>
/// 导入食谱食材的响应DTO
/// </summary>
public class ImportedRecipeIngredientDto
{
    public string Id { get; set; } = string.Empty;
    public string? IngredientId { get; set; }
    public string OriginalText { get; set; } = string.Empty;
    public string? ParsedName { get; set; }
    public decimal? Quantity { get; set; }
    public string? Unit { get; set; }
    public string? IngredientName { get; set; } // 如果匹配到标准食材，显示名称
}

