using System;
using System.Text;

public static class TestVisual {
    public static void Main(string[] lines) {
        Console.OutputEncoding = new UTF8Encoding(false);
        var order = new VisualOrder();
        foreach (var line in lines) Console.WriteLine(order.Line(line));
    }
}
