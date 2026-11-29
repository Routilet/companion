package tooltemp

import (
 "crypto/rand"
 "encoding/hex"
 "errors"
 "fmt"
 "os/exec"
 "path/filepath"
 "strings"
 "syscall"
 "unsafe"

 "golang.org/x/sys/windows"
)

func systemFallback()string{p,e:=windows.KnownFolderPath(windows.FOLDERID_ProgramData,0);if e!=nil{return ""};return p}
func configureProbe(cmd *exec.Cmd){cmd.SysProcAttr=&syscall.SysProcAttr{HideWindow:true}}

// Do not trust a shared parent merely because it is writable. Reject reparse
// points and ACLs granting untrusted principals control of any ancestor or
// deletion of its children. Unknown allow-ACE forms fail closed.
func secureParent(root,user string)error{
 volume:=filepath.VolumeName(root)
 if len(volume)!=2||volume[1]!=':'{return errors.New("工具链临时目录必须位于本地磁盘")}
 trusted:=func(s string)bool{return s==user||s=="S-1-5-18"||s=="S-1-5-32-544"||s=="S-1-5-80-956008885-3418522649-1831038044-1853292631-2271478464"}
 // FILE_DELETE_CHILD (0x40), DELETE, WRITE_DAC, WRITE_OWNER, GENERIC_ALL.
 const dangerous windows.ACCESS_MASK=0x40|windows.DELETE|windows.WRITE_DAC|windows.WRITE_OWNER|windows.GENERIC_ALL
 for p:=filepath.Clean(root);;p=filepath.Dir(p){
  ptr,err:=windows.UTF16PtrFromString(p);if err!=nil{return err}
  attr,err:=windows.GetFileAttributes(ptr);if err!=nil{return err}
  if attr&windows.FILE_ATTRIBUTE_DIRECTORY==0||attr&windows.FILE_ATTRIBUTE_REPARSE_POINT!=0{return fmt.Errorf("目录不是普通本地目录：%s",p)}
  sd,err:=windows.GetNamedSecurityInfo(p,windows.SE_FILE_OBJECT,windows.OWNER_SECURITY_INFORMATION|windows.DACL_SECURITY_INFORMATION);if err!=nil{return err}
  owner,_,err:=sd.Owner();if err!=nil{return err};if owner==nil{return fmt.Errorf("无法确定目录所有者：%s",p)};if !trusted(owner.String()){return fmt.Errorf("目录所有者不受信任：%s (%s)",p,owner.String())}
  acl,_,err:=sd.DACL();if err!=nil{return err};if acl==nil{return fmt.Errorf("目录没有限制访问的 ACL：%s",p)}
  for i:=uint32(0);i<uint32(acl.AceCount);i++{
   var ace *windows.ACCESS_ALLOWED_ACE
   if err=windows.GetAce(acl,i,&ace);err!=nil{return err}
   if ace.Header.AceFlags&windows.INHERIT_ONLY_ACE!=0{continue}
   switch ace.Header.AceType{
   case windows.ACCESS_DENIED_ACE_TYPE:continue
   case windows.ACCESS_ALLOWED_ACE_TYPE:
    if ace.Mask&dangerous!=0{sid:=(*windows.SID)(unsafe.Pointer(&ace.SidStart));if !trusted(sid.String()){return fmt.Errorf("目录允许其他用户控制或删除内容：%s",p)}}
   default:return fmt.Errorf("无法验证目录访问控制规则：%s",p)
   }
  }
  if filepath.Dir(p)==p{break}
 }
 return nil
}

// Create with a protected DACL from the first instant, not chmod afterwards.
// Use an unpredictable per-operation name directly under a verified parent;
// no persistent shared folder can be pre-created by another user.
func privateMkdir(root,prefix string)(string,error){
 if !filepath.IsAbs(root)||strings.ContainsAny(prefix,"\\/:"){return "",errors.New("临时目录参数无效")}
 u,err:=windows.GetCurrentProcessToken().GetTokenUser();if err!=nil{return "",err}
 user:=u.User.Sid.String()
 if err=secureParent(root,user);err!=nil{return "",err}
 sd,err:=windows.SecurityDescriptorFromString("D:P(A;OICI;FA;;;SY)(A;OICI;FA;;;"+user+")");if err!=nil{return "",err}
 sa:=windows.SecurityAttributes{Length:uint32(unsafe.Sizeof(windows.SecurityAttributes{})),SecurityDescriptor:sd}
 for i:=0;i<8;i++{
  var random [16]byte;if _,err=rand.Read(random[:]);err!=nil{return "",err}
  path:=filepath.Join(root,prefix+hex.EncodeToString(random[:]))
  ptr,err:=windows.UTF16PtrFromString(path);if err!=nil{return "",err}
  if err=windows.CreateDirectory(ptr,&sa);err==nil{return path,nil}
  if !errors.Is(err,windows.ERROR_ALREADY_EXISTS){return "",err}
 }
 return "",errors.New("无法分配唯一临时目录")
}
