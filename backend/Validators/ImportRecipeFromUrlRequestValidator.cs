using FluentValidation;
using Overcooked.API.Dtos.Requests;

namespace Overcooked.API.Validators;

/// <summary>
/// URL 导入请求验证器
/// 验证 URL 格式是否正确
/// </summary>
public class ImportRecipeFromUrlRequestValidator : AbstractValidator<ImportRecipeFromUrlRequest>
{
    public ImportRecipeFromUrlRequestValidator()
    {
        RuleFor(x => x.SourceUrl)
            .NotEmpty()
            .WithMessage("URL 不能为空")
            .Must(BeAValidUrl)
            .WithMessage("请输入有效的 URL（必须以 http:// 或 https:// 开头）")
            .MaximumLength(2000)
            .WithMessage("URL 长度不能超过 2000 个字符");
    }

    /// <summary>
    /// 验证 URL 格式
    /// </summary>
    private bool BeAValidUrl(string? url)
    {
        if (string.IsNullOrWhiteSpace(url))
            return false;

        return Uri.TryCreate(url, UriKind.Absolute, out var uri) &&
               (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);
    }
}

