namespace Overcooked.API.Dtos.Requests;

/// <summary>
/// 创建购物车项目的请求DTO
/// </summary>
public class CreateShoppingItemRequest
{
    /// <summary>
    /// 食材名称（如果IngredientId为空，将根据此名称查找或创建食材）
    /// </summary>
    public string? IngredientName { get; set; }
    
    /// <summary>
    /// 食材ID（可选，如果提供则直接使用）
    /// </summary>
    public string? IngredientId { get; set; }
    
    /// <summary>
    /// 数量
    /// </summary>
    public decimal Quantity { get; set; }
    
    /// <summary>
    /// 单位
    /// </summary>
    public string? Unit { get; set; }
    
    /// <summary>
    /// 是否已购买
    /// </summary>
    public bool IsPurchased { get; set; } = false;
}

/// <summary>
/// 更新购物车项目的请求DTO
/// </summary>
public class UpdateShoppingItemRequest
{
    /// <summary>
    /// 食材名称（可选）
    /// </summary>
    public string? IngredientName { get; set; }
    
    /// <summary>
    /// 食材ID（可选）
    /// </summary>
    public string? IngredientId { get; set; }
    
    /// <summary>
    /// 数量
    /// </summary>
    public decimal? Quantity { get; set; }
    
    /// <summary>
    /// 单位
    /// </summary>
    public string? Unit { get; set; }
    
    /// <summary>
    /// 是否已购买
    /// </summary>
    public bool? IsPurchased { get; set; }
}
