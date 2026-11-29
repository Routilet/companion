//go:build windows

package localrun

import (
 "crypto/rand"
 "encoding/hex"
 "fmt"
 "os"
 "path/filepath"
 "strings"
 "unsafe"

 "golang.org/x/sys/windows"
)

func asciiPath(p string) bool { return filepath.IsAbs(p) && strings.IndexFunc(p,func(r rune)bool{return r>127})<0 }

func shortTempPath(p string) string {
 name,e:=windows.UTF16PtrFromString(p);if e!=nil{return ""}
 buf:=make([]uint16,32768)
 n,e:=windows.GetShortPathName(name,&buf[0],uint32(len(buf)))
 if e!=nil||n==0||n>=uint32(len(buf)){return ""}
 return windows.UTF16ToString(buf[:n])
}

// A new private directory directly under the system ProgramData folder.
// Never reuse a shared, predictable application directory.
func privateProgramDataTemp(prefix string)(string,error){
 root,e:=windows.GetKnownFolderPath(windows.FOLDERID_ProgramData,0)
 if e!=nil||!asciiPath(root){return "",fmt.Errorf("ProgramData 路径不可用: %v",e)}
 root,e=filepath.EvalSymlinks(root);if e!=nil||!asciiPath(root){return "",fmt.Errorf("ProgramData 路径不可用: %v",e)}
 u,e:=windows.GetCurrentProcessToken().GetTokenUser();if e!=nil{return "",e}
 sd,e:=windows.SecurityDescriptorFromString("D:P(A;OICI;FA;;;"+u.User.Sid.String()+")(A;OICI;FA;;;SY)(A;OICI;FA;;;BA)")
 if e!=nil{return "",e}
 sa:=windows.SecurityAttributes{Length:uint32(unsafe.Sizeof(windows.SecurityAttributes{})),SecurityDescriptor:sd}
 var id [16]byte;if _,e=rand.Read(id[:]);e!=nil{return "",e}
 p:=filepath.Join(root,prefix+hex.EncodeToString(id[:]))
 name,e:=windows.UTF16PtrFromString(p);if e!=nil{return "",e}
 if e=windows.CreateDirectory(name,&sa);e!=nil{return "",e}
 return p,nil
}
func compatibleTemp(prefix string)(string,error){
 root:=os.Getenv("ROUTILET_TEMP")
 if root!="" {
  if !asciiPath(root){return "",fmt.Errorf("ROUTILET_TEMP 必须是可写的纯 ASCII 绝对路径")}
  return os.MkdirTemp(root,prefix)
 }
 p,e:=os.MkdirTemp("",prefix)
 if e==nil {
  if asciiPath(p){return p,nil}
  if short:=shortTempPath(p);asciiPath(short){return short,nil}
  if e=os.RemoveAll(p);e!=nil{return "",e}
 }
 p,e=privateProgramDataTemp(prefix)
 if e==nil{return p,nil}
 return "",fmt.Errorf("无法创建兼容的临时目录，请将 ROUTILET_TEMP 设为可写的英文路径: %w",e)
}
func compilerTempEnv(env []string,p string)[]string{
 if env==nil{env=os.Environ()}
 out:=make([]string,0,len(env)+3)
 for _,v:=range env{key,_,_:=strings.Cut(v,"=");if strings.EqualFold(key,"TEMP")||strings.EqualFold(key,"TMP")||strings.EqualFold(key,"TMPDIR"){continue};out=append(out,v)}
 return append(out,"TEMP="+p,"TMP="+p,"TMPDIR="+p)
}
