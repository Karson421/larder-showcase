using FluentValidation;
using Overcooked.API.Dtos.Requests;

namespace Overcooked.API.Validators;

/// <summary>
/// CreateRecipeRequest的验证器
/// 定义创建Recipe时的数据验证规则
/// </summary>
public class CreateRecipeRequestValidator : AbstractValidator<CreateRecipeRequest>
{
    public CreateRecipeRequestValidator()
    {
        // TODO: 添加验证规则
        // 示例：
        // RuleFor(x => x.Title)
        //     .NotEmpty().WithMessage("标题不能为空")
        //     .MaximumLength(100).WithMessage("标题长度不能超过100个字符");
        
        // RuleFor(x => x.Description)
        //     .MaximumLength(1000).WithMessage("描述长度不能超过1000个字符");
        
        // RuleFor(x => x.Servings)
        //     .GreaterThan(0).WithMessage("份数必须大于0")
        //     .When(x => x.Servings.HasValue);
    }
}

