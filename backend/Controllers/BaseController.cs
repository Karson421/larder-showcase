using Microsoft.AspNetCore.Mvc;
using Overcooked.API.Dtos.Responses;
using Overcooked.API.Data;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.EntityFrameworkCore;

namespace Overcooked.API.Controllers;

/// <summary>
/// 控制器基类，提供通用的控制器功能
/// 使用标准 HTTP 状态码，清晰明确
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
public abstract class BaseController : ControllerBase
{
    #region 2xx 成功响应

    /// <summary>
    /// 200 OK - 请求成功
    /// </summary>
    protected IActionResult Ok200<T>(T data, string? message = null)
    {
        return StatusCode(StatusCodes.Status200OK, 
            ApiResponse<T>.SuccessResponse(data, message));
    }

    /// <summary>
    /// 201 Created - 资源创建成功
    /// </summary>
    protected IActionResult Created201<T>(T data, string? message = "创建成功")
    {
        return StatusCode(StatusCodes.Status201Created, 
            ApiResponse<T>.SuccessResponse(data, message));
    }

    /// <summary>
    /// 204 No Content - 请求成功但无返回内容（常用于删除操作）
    /// </summary>
    protected IActionResult NoContent204()
    {
        return StatusCode(StatusCodes.Status204NoContent);
    }

    #endregion

    #region 4xx 客户端错误

    /// <summary>
    /// 400 Bad Request - 请求参数错误
    /// </summary>
    protected IActionResult BadRequest400(string message, List<string>? errors = null)
    {
        return StatusCode(StatusCodes.Status400BadRequest, 
            ApiResponse<object>.ErrorResponse(message, errors));
    }

    /// <summary>
    /// 401 Unauthorized - 未授权（未登录）
    /// </summary>
    protected IActionResult Unauthorized401(string message = "未授权，请先登录")
    {
        return StatusCode(StatusCodes.Status401Unauthorized, 
            ApiResponse<object>.ErrorResponse(message));
    }

    /// <summary>
    /// 403 Forbidden - 禁止访问（已登录但无权限）
    /// </summary>
    protected IActionResult Forbidden403(string message = "无权访问该资源")
    {
        return StatusCode(StatusCodes.Status403Forbidden, 
            ApiResponse<object>.ErrorResponse(message));
    }

    /// <summary>
    /// 404 Not Found - 资源未找到
    /// </summary>
    protected IActionResult NotFound404(string message = "资源未找到")
    {
        return StatusCode(StatusCodes.Status404NotFound, 
            ApiResponse<object>.ErrorResponse(message));
    }

    /// <summary>
    /// 409 Conflict - 资源冲突（如重复创建）
    /// </summary>
    protected IActionResult Conflict409(string message = "资源冲突")
    {
        return StatusCode(StatusCodes.Status409Conflict, 
            ApiResponse<object>.ErrorResponse(message));
    }

    /// <summary>
    /// 422 Unprocessable Entity - 语义错误（参数格式正确但业务逻辑不允许）
    /// </summary>
    protected IActionResult UnprocessableEntity422(string message, List<string>? errors = null)
    {
        return StatusCode(StatusCodes.Status422UnprocessableEntity, 
            ApiResponse<object>.ErrorResponse(message, errors));
    }

    #endregion

    #region 5xx 服务器错误

    /// <summary>
    /// 500 Internal Server Error - 服务器内部错误
    /// </summary>
    protected IActionResult InternalServerError500(string message = "服务器内部错误")
    {
        return StatusCode(StatusCodes.Status500InternalServerError, 
            ApiResponse<object>.ErrorResponse(message));
    }

    #endregion

    #region 兼容旧方法（向后兼容）

    /// <summary>
    /// [已弃用] 使用 Ok200 代替
    /// </summary>
    [Obsolete("请使用 Ok200 方法，状态码更明确")]
    protected IActionResult Success<T>(T data, string? message = null) => Ok200(data, message);

    /// <summary>
    /// [已弃用] 使用 BadRequest400 代替
    /// </summary>
    [Obsolete("请使用 BadRequest400 方法，状态码更明确")]
    protected IActionResult Error(string message, List<string>? errors = null) => BadRequest400(message, errors);

    #endregion

    #region 用户相关辅助方法

    /// <summary>
    /// 获取当前登录用户的ID
    /// 优先从认证上下文（Claims）获取，如果没有则返回默认用户ID（开发阶段）
    /// </summary>
    /// <returns>用户ID</returns>
    protected string GetCurrentUserId()
    {
        // 1. 尝试从认证上下文获取用户ID
        if (User?.Identity?.IsAuthenticated == true)
        {
            // 从 Claims 中获取用户ID（常见的 Claim 类型）
            var userIdClaim = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier) 
                           ?? User.FindFirst("sub") 
                           ?? User.FindFirst("userId") 
                           ?? User.FindFirst("id");
            
            if (userIdClaim != null && !string.IsNullOrEmpty(userIdClaim.Value))
            {
                if (Guid.TryParse(userIdClaim.Value, out _))
                {
                    return userIdClaim.Value;
                }

                // Clerk user IDs are not GUIDs; map to Users table via GoogleIdentifier.
                var db = HttpContext?.RequestServices?.GetService<ApplicationDbContext>();
                if (db != null)
                {
                    var matched = db.Users
                        .AsNoTracking()
                        .FirstOrDefault(u => u.GoogleIdentifier == userIdClaim.Value);
                    if (matched != null)
                    {
                        return matched.Id.ToString();
                    }
                }
            }
        }

        // 2. 开发阶段：如果没有认证，使用默认用户ID
        // 这是初始化脚本创建的默认用户
        // 注意：在生产环境中，应该返回错误而不是默认用户ID
        if (HttpContext?.RequestServices.GetRequiredService<IWebHostEnvironment>().IsDevelopment() != true) throw new UnauthorizedAccessException();
        var defaultUserId = "11111111-1111-1111-1111-111111111111";
        
        // 记录警告：使用默认用户ID（仅在开发环境）
        var logger = HttpContext?.RequestServices?.GetService<ILogger<BaseController>>();
        if (logger != null)
        {
            logger.LogWarning("⚠️ [GetCurrentUserId] 用户未认证，使用默认用户ID: {DefaultUserId}", defaultUserId);
        }
        
        return defaultUserId;
    }

    /// <summary>
    /// 检查当前用户是否已认证
    /// </summary>
    /// <returns>如果已认证返回 true，否则返回 false</returns>
    protected bool IsAuthenticated()
    {
        return User?.Identity?.IsAuthenticated == true;
    }

    #endregion
}


