//go:build !windows

package tooltemp

import("os";"os/exec")
func systemFallback()string{return ""}
func configureProbe(cmd *exec.Cmd){}
func privateMkdir(root,prefix string)(string,error){return os.MkdirTemp(root,prefix)}
