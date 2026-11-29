package tooltemp
import (
 "strings"
 "testing"
)
func TestDiagnosticVersionPrivacy(t *testing.T){
 for _,tc:=range []struct{in,want string}{{"gcc.exe (MSYS2) 16.2.0\nC:/Users/secret","16.2.0"},{"GNU gdb (GDB) 16.3","16.3"},{"Apple clang version 17.0.0","17.0.0"},{"C:/Users/secret", "无法识别"}}{
  if got:=parseToolVersion(tc.in);got!=tc.want{t.Fatalf("%q: %q",tc.in,got)}
 }
 s:=AboutSummary("Test","1.2.3");if !strings.Contains(s,"Test: 1.2.3")||!strings.Contains(s,"OS:"){t.Fatal(s)}
}
