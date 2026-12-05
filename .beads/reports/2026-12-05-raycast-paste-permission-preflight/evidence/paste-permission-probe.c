#include <ApplicationServices/ApplicationServices.h>
#include <stdbool.h>
#include <stdio.h>
#include <unistd.h>

static bool permitted() { return AXIsProcessTrusted() && CGPreflightPostEventAccess(); }

int main(void) {
  bool pastePermitted = permitted();
  bool ax = AXIsProcessTrusted();
  bool post = CGPreflightPostEventAccess();
  if (pastePermitted != (ax && post)) return 3;
  printf("{\"pid\":%d,\"parent\":%d,\"uid\":%u,\"accessibility\":%s,\"eventPostAccess\":%s,\"pastePermitted\":%s}\n",
    getpid(), getppid(), getuid(), ax ? "true" : "false", post ? "true" : "false", pastePermitted ? "true" : "false");
  return 0;
}
