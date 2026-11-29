package tooltemp

import("os";"path/filepath";"runtime";"strings";"testing")

func TestMkdirAndChildEnv(t *testing.T){
 if runtime.GOOS=="windows"{t.Setenv("ROUTILET_TEMP",t.TempDir())}
 dir,err:=Mkdir("routilet-test-");if err!=nil{t.Fatal(err)};defer os.RemoveAll(dir)
 if !filepath.IsAbs(dir){t.Fatal(dir)}
 if runtime.GOOS=="windows"{env:=Env([]string{"temp=old","TMP=old","OTHER=1"},dir);if len(env)!=3||!strings.Contains(strings.Join(env,"\n"),"TEMP="+dir)||!strings.Contains(strings.Join(env,"\n"),"TMP="+dir){t.Fatal(env)}}
}
func TestInvalidOverride(t *testing.T){if runtime.GOOS!="windows"{t.Skip("Windows only")};t.Setenv("ROUTILET_TEMP","relative");if dir,err:=Mkdir("test-");err==nil{os.RemoveAll(dir);t.Fatal("accepted relative override")}}
func TestCheckDirectory(t *testing.T){root:=t.TempDir();if err:=CheckDirectory(root);err!=nil{t.Fatal(err)};entries,err:=os.ReadDir(root);if err!=nil||len(entries)!=0{t.Fatalf("cleanup: %v %v",entries,err)}}
