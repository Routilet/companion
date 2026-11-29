//go:build windows

package localrun

import ("os";"path/filepath";"strings";"testing")

func TestCompatibleTemp(t *testing.T){
 root:=t.TempDir()
 t.Setenv("ROUTILET_TEMP",root)
 if !asciiPath(root){t.Skip("test root is not ASCII")}
 p,e:=compatibleTemp("observer-");if e!=nil{t.Fatal(e)};defer os.RemoveAll(p)
 if filepath.Dir(p)!=root{t.Fatal(p)}
 if e=os.WriteFile(filepath.Join(p,"probe"),[]byte("ok"),0600);e!=nil{t.Fatal(e)}
 env:=compilerTempEnv([]string{"Temp=old","TMP=old","TMPDIR=old","Path=x"},p)
 if len(env)!=4||strings.Join(env,";")!="Path=x;TEMP="+p+";TMP="+p+";TMPDIR="+p{t.Fatal(env)}
 t.Setenv("ROUTILET_TEMP",filepath.Join(root,"中文"))
 if _,e=compatibleTemp("bad-");e==nil{t.Fatal("non-ASCII override accepted")}
}
func TestChineseSystemTemp(t *testing.T){
 t.Setenv("ROUTILET_TEMP","")
 root:=filepath.Join(t.TempDir(),"中文目录")
 if e:=os.Mkdir(root,0700);e!=nil{t.Fatal(e)}
 t.Setenv("TEMP",root);t.Setenv("TMP",root)
 p,e:=compatibleTemp("observer-");if e!=nil{t.Fatal(e)};defer os.RemoveAll(p)
 if !asciiPath(p){t.Fatal(p)}
 if e=os.WriteFile(filepath.Join(p,"probe"),[]byte("ok"),0600);e!=nil{t.Fatal(e)}
}
