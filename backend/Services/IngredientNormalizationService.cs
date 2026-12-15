using System.Text.RegularExpressions;

namespace Overcooked.API.Services;

/// <summary>
/// 食材名称规范化服务
/// 统一处理食材名称的规范化（用于查找匹配）和标准化（用于存储）
/// </summary>
public class IngredientNormalizationService
{
    /// <summary>
    /// 规范化食材名称 key（用于查找匹配）
    /// 处理：大小写、标点符号、复数形式、修饰词（如：diced, chopped, sliced）
    /// </summary>
    /// <param name="rawName">原始食材名称</param>
    /// <returns>规范化后的 key（小写、单数形式、无修饰词）</returns>
    /// <example>
    /// "Tomatoes" -> "tomato"
    /// "tomatoes, diced" -> "tomato"
    /// "Potatoes, chopped" -> "potato"
    /// "onion, sliced" -> "onion"
    /// </example>
    public string NormalizeKey(string rawName)
    {
        if (string.IsNullOrWhiteSpace(rawName))
            return string.Empty;

        var cleaned = rawName.Trim().ToLowerInvariant();

        // 移除修饰词（如：diced, chopped, sliced, minced, grated 等）
        cleaned = RemoveModifiers(cleaned);

        // 移除末尾标点符号
        cleaned = Regex.Replace(cleaned, @"[.,;:!?]+$", "");

        // 处理复数形式
        // 1. 处理以 "ies" 结尾的复数（如：tomatoes -> tomato, cherries -> cherry）
        if (cleaned.EndsWith("ies") && cleaned.Length > 3)
        {
            cleaned = cleaned[..^3] + "y";
        }
        // 2. 处理以 "es" 结尾的复数（如：potatoes -> potato, boxes -> box）
        else if (cleaned.EndsWith("es") && cleaned.Length > 3)
        {
            // 排除一些特殊情况（如：cheese, rice）
            var beforeEs = cleaned[..^2];
            if (!beforeEs.EndsWith("s") && !beforeEs.EndsWith("x") && !beforeEs.EndsWith("z") &&
                !beforeEs.EndsWith("ch") && !beforeEs.EndsWith("sh"))
            {
                cleaned = beforeEs;
            }
        }
        // 3. 处理以 "s" 结尾的复数（如：apples -> apple, oranges -> orange）
        else if (cleaned.EndsWith("s") && !cleaned.EndsWith("ss"))
        {
            // 排除一些特殊情况（如：rice, cheese, fish）
            var beforeS = cleaned[..^1];
            if (!IsUncountableNoun(beforeS))
            {
                cleaned = beforeS;
            }
        }

        return cleaned.Trim();
    }

    /// <summary>
    /// 移除食材名称中的修饰词（如：diced, chopped, sliced 等）
    /// </summary>
    private string RemoveModifiers(string name)
    {
        // 常见的食材修饰词列表
        var modifiers = new[]
        {
            "diced", "chopped", "sliced", "minced", "grated", "shredded", "crushed",
            "peeled", "seeded", "cored", "trimmed", "cleaned", "washed",
            "fresh", "dried", "frozen", "canned", "cooked", "raw", "uncooked",
            "whole", "halved", "quartered", "cubed", "julienned", "matchstick",
            "finely", "roughly", "coarsely", "thinly", "thickly",
            "optional", "for garnish", "to taste", "as needed"
        };

        // 按长度降序排序，先匹配长的修饰词
        var sortedModifiers = modifiers.OrderByDescending(m => m.Length);

        foreach (var modifier in sortedModifiers)
        {
            // 匹配修饰词（可能在逗号前后，或单独出现）
            var patterns = new[]
            {
                $@"\s*,\s*{Regex.Escape(modifier)}\s*",  // ", diced" 或 ",diced"
                $@"\s*{Regex.Escape(modifier)}\s*,",     // "diced,"
                $@"\s+{Regex.Escape(modifier)}\s*$",    // " diced" 在末尾
                $@"^{Regex.Escape(modifier)}\s+",        // "diced " 在开头
            };

            foreach (var pattern in patterns)
            {
                name = Regex.Replace(name, pattern, " ", RegexOptions.IgnoreCase);
            }
        }

        // 清理多余的空格
        name = Regex.Replace(name, @"\s+", " ").Trim();

        return name;
    }

    /// <summary>
    /// 标准化食材名称（用于存储）
    /// 将规范化 key 转换为标准格式（首字母大写，单数形式）
    /// </summary>
    /// <param name="rawName">原始食材名称</param>
    /// <returns>标准化后的名称（首字母大写）</returns>
    /// <example>
    /// "tomatoes" -> "Tomato"
    /// "TOMATOES" -> "Tomato"
    /// "tomatoes, diced" -> "Tomato"
    /// </example>
    public string StandardizeName(string rawName)
    {
        var key = NormalizeKey(rawName);

        if (string.IsNullOrEmpty(key))
            return key;

        // 首字母大写，其余小写
        return char.ToUpperInvariant(key[0]) + key[1..];
    }

    /// <summary>
    /// 判断是否为不可数名词（不需要去复数）
    /// </summary>
    private static bool IsUncountableNoun(string word)
    {
        // 常见的不可数名词列表
        var uncountableNouns = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "rice", "cheese", "fish", "bread", "water", "milk", "sugar",
            "salt", "flour", "butter", "oil", "vinegar", "honey", "yogurt",
            "meat", "chicken", "beef", "pork", "lamb", "turkey"
        };

        return uncountableNouns.Contains(word);
    }
}

