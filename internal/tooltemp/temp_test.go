package tooltemp

import (
 "os"
 "path/filepath"
 "runtime"
 "strings"
 "testing"
)

// CI runners can place TEMP on a volume whose root is not trusted. Exercise
// the real selection policy, rather than assuming t.TempDir has a safe ACL.
func safeTestRoot(t *testing.T)string{
 t.Helper()
 if runtime.GOOS!="windows"{return t.TempDir()}
 t.Setenv("APPDATA",t.TempDir())
 t.Setenv("ROUTILET_TEMP","")
 root,err:=Mkdir("routilet-test-root-")
 if err!=nil{t.Fatalf("no safe test root: %v",err)}
 t.Cleanup(func(){if err:=os.RemoveAll(root);err!=nil{t.Errorf("remove test root: %v",err)}})
 return root
}
func TestMkdirAndChildEnv(t *testing.T){
 if runtime.GOOS=="windows"{t.Setenv("ROUTILET_TEMP",safeTestRoot(t))}
 dir,err:=Mkdir("routilet-test-");if err!=nil{t.Fatal(err)};defer os.RemoveAll(dir)
 if !filepath.IsAbs(dir){t.Fatal(dir)}
 if runtime.GOOS=="windows"{env:=Env([]string{"temp=old","TMP=old","OTHER=1"},dir);if len(env)!=3||!strings.Contains(strings.Join(env,"\n"),"TEMP="+dir)||!strings.Contains(strings.Join(env,"\n"),"TMP="+dir){t.Fatal(env)}}
}
func TestInvalidOverride(t *testing.T){if runtime.GOOS!="windows"{t.Skip("Windows only")};t.Setenv("ROUTILET_TEMP","relative");if dir,err:=Mkdir("test-");err==nil{os.RemoveAll(dir);t.Fatal("accepted relative override")}}
func TestCheckDirectory(t *testing.T){root:=safeTestRoot(t);if err:=CheckDirectory(root);err!=nil{t.Fatal(err)};entries,err:=os.ReadDir(root);if err!=nil||len(entries)!=0{t.Fatalf("cleanup: %v %v",entries,err)}}
