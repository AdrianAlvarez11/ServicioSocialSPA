using System.Text.RegularExpressions;

namespace ServicioSocialITESRC.Validators
{
    public class NumControlValidator
    {
        public static bool EsValido(string? numero, IEnumerable<string> letrasCarrera)
        {
            if (string.IsNullOrEmpty(numero) || numero.Length != 8
                || !Regex.IsMatch(numero, @"^[0-9]{2}1\p{L}[A-Z0-9][0-9]{3}$",
                    RegexOptions.IgnoreCase | RegexOptions.CultureInvariant))
                return false;

            var letraControl = numero.Substring(3, 1);
            return letrasCarrera.Any(letra => string.Equals(
                letra?.Trim(), letraControl, StringComparison.OrdinalIgnoreCase));
        }
    }
}
