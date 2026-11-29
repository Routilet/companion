//go:build !windows

package localrun

import "os"

func compatibleTemp(prefix string)(string,error){return os.MkdirTemp("",prefix)}
func compilerTempEnv(env []string,p string)[]string{return env}
