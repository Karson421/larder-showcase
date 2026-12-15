using Microsoft.AspNetCore.Mvc;
using Overcooked.API.Dtos.Responses;
using Overcooked.API.Data;
using Microsoft.EntityFrameworkCore;

namespace Overcooked.API.Controllers;

/// <summary>
/// 标准食材控制器
/// 提供标准食材表和映射表数据，供前端显示时使用
/// </summary>
[ApiController]
[Route("api/[controller]")]
public class StandardIngredientsController : BaseController
{
    private readonly ApplicationDbContext _db;
    private readonly ILogger<StandardIngredientsController> _logger;

    public StandardIngredientsController(ApplicationDbContext db, ILogger<StandardIngredientsController> logger)
    {
        _db = db;
        _logger = logger;
    }

    /// <summary>
    /// 获取所有标准食材（用于前端本地缓存）
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll()
    {
        // 使用原始SQL查询（因为StandardIngredients不在DbContext中）
        var standards = new List<StandardIngredientDto>();
        
        var connection = _db.Database.GetDbConnection();
        await connection.OpenAsync();
        
        try
        {
            using var command = connection.CreateCommand();
            command.CommandText = @"SELECT id, name, normalizedkey, frequency, variantcount 
                                    FROM StandardIngredients 
                                    ORDER BY frequency DESC";
            
            using var reader = await command.ExecuteReaderAsync();
            while (await reader.ReadAsync())
            {
                standards.Add(new StandardIngredientDto
                {
                    Id = reader.GetInt32(0),
                    Name = reader.GetString(1),
                    NormalizedKey = reader.GetString(2),
                    Frequency = reader.GetInt32(3),
                    VariantCount = reader.GetInt32(4)
                });
            }
        }
        finally
        {
            await connection.CloseAsync();
        }

        return Ok200(standards, "获取标准食材列表成功");
    }

    /// <summary>
    /// 获取所有映射关系（用于前端本地缓存）
    /// </summary>
    [HttpGet("mappings")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetMappings()
    {
        var mappings = new List<IngredientMappingDto>();
        
        var connection = _db.Database.GetDbConnection();
        await connection.OpenAsync();
        
        try
        {
            using var command = connection.CreateCommand();
            command.CommandText = @"SELECT 
                        i.""Id"",
                        i.""Name"",
                        s.id,
                        s.name,
                        s.normalizedkey
                      FROM IngredientStandardMappings m
                      JOIN ""Ingredients"" i ON m.ingredientid = i.""Id""
                      JOIN StandardIngredients s ON m.standardingredientid = s.id";
            
            using var reader = await command.ExecuteReaderAsync();
            while (await reader.ReadAsync())
            {
                mappings.Add(new IngredientMappingDto
                {
                    IngredientId = reader.GetGuid(0),
                    IngredientName = reader.GetString(1),
                    StandardId = reader.GetInt32(2),
                    StandardName = reader.GetString(3),
                    NormalizedKey = reader.GetString(4)
                });
            }
        }
        finally
        {
            await connection.CloseAsync();
        }

        return Ok200(mappings, "获取映射关系成功");
    }

    /// <summary>
    /// 模糊匹配食材名称到标准食材（用于前端显示优化）
    /// </summary>
    /// <param name="ingredientName">原始食材名称</param>
    /// <param name="threshold">相似度阈值（0-1，默认0.7）</param>
    [HttpGet("fuzzy-match")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<IActionResult> FuzzyMatch([FromQuery] string ingredientName, [FromQuery] double threshold = 0.7)
    {
        if (string.IsNullOrWhiteSpace(ingredientName))
        {
            return BadRequest400("食材名称不能为空");
        }

        // 使用 PostgreSQL 的相似度函数（pg_trgm 扩展）
        FuzzyMatchDto? result = null;
        
        var connection = _db.Database.GetDbConnection();
        await connection.OpenAsync();
        
        try
        {
            using var command = connection.CreateCommand();
            command.CommandText = @"SELECT 
                        s.id,
                        s.name,
                        s.normalizedkey,
                        similarity(LOWER(s.name), LOWER(@name)) AS similarity_score
                      FROM StandardIngredients s
                      WHERE similarity(LOWER(s.name), LOWER(@name)) >= @threshold
                      ORDER BY similarity_score DESC, s.frequency DESC
                      LIMIT 1";
            
            var param1 = command.CreateParameter();
            param1.ParameterName = "@name";
            param1.Value = ingredientName;
            command.Parameters.Add(param1);
            
            var param2 = command.CreateParameter();
            param2.ParameterName = "@threshold";
            param2.Value = threshold;
            command.Parameters.Add(param2);
            
            using var reader = await command.ExecuteReaderAsync();
            if (await reader.ReadAsync())
            {
                result = new FuzzyMatchDto
                {
                    Id = reader.GetInt32(0),
                    Name = reader.GetString(1),
                    NormalizedKey = reader.GetString(2),
                    SimilarityScore = reader.GetDouble(3)
                };
            }
        }
        finally
        {
            await connection.CloseAsync();
        }

        if (result == null)
        {
            return NotFound404("未找到相似的标准食材");
        }

        return Ok200(result, $"找到相似标准食材（相似度: {result.SimilarityScore:F2}）");
    }
}

// DTOs
public class StandardIngredientDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string NormalizedKey { get; set; } = string.Empty;
    public int Frequency { get; set; }
    public int VariantCount { get; set; }
}

public class IngredientMappingDto
{
    public Guid IngredientId { get; set; }
    public string IngredientName { get; set; } = string.Empty;
    public int StandardId { get; set; }
    public string StandardName { get; set; } = string.Empty;
    public string NormalizedKey { get; set; } = string.Empty;
}

public class FuzzyMatchDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string NormalizedKey { get; set; } = string.Empty;
    public double SimilarityScore { get; set; }
}

