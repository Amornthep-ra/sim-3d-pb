// Names a sketch cannot reuse in PBIDE: C++, the ESP32 core, NKP_ONE.h and the DHT_ESP32 and Smart_Farm plugins
// already declare them. Collected by compiling "int NAME = 0;" and "void NAME() {}" with PBIDE's own compiler.
const taken = `
  A0 A1 A2 A3 A4 A5 A6 A7 A8 A9 ACCESSPERMS ACCHI ACCLO alignas alignof ALIGNPAD ALIGNUP ALL alloca ALLPERMS
  AM2301 ANALOG and ao arc4random ARDUINO asm assert ATOMCTL Back_color basename beep beep_off beep_on BIN BIT
  bit bitClear bitRead bitSet bitToggle bitWrite BLACK bool boolean BR break btClassicInUse btInUse btStart
  btStarted btStop BUFSIZ BUSY byte CANCEL case catch CCOMPARE CCOUNT CHANGE char CHARGEPUMP class cli clock
  COLUMNADDR COMSCANDEC COMSCANINC concept CONFIGID0 CONFIGID1 const const_cast consteval constexpr constrain
  continue CPENABLE DAC1 DAC2 DBREAKA DBREAKC DDR DEBUGCAUSE DEC decltype DEFAULT default DEFFILEMODE degrees
  delete DEPC derivative derivative_B DeviceAddress df2str df2xstr DHT11 DHT12 DHT21 DHT22 disableCore0WDT
  disableCore1WDT DISABLED DISPLAY display DISPLAYALLON DISPLAYOFF DISPLAYON do double drand48 DS1822MODEL
  DS1825MODEL DS18B20MODEL DS18S20MODEL DS28EA00MODEL DSRSET dynamic_cast else emptyString encoderA encoderB
  encoderBegin encoderCount encoderIsReady encoderReady enum environ errno errors errors_B errQUEUE_EMPTY
  errQUEUE_FULL errQUEUE_YIELD EspLogArgType EULER exc_cause_table explicit extern F false fast_putc fcloseall
  fd_mask fd_set fds_bits float for fork friend Front_color fropen fs fwopen getApbFrequency getchar
  getdtablesize getegid geteuid getgid gethostid getlogin getpagesize getpgrp getpid getppid getuid getusershell
  getwchar goto HEX HIGH highByte HSPI htonl htons IBREAKA IBREAKENABLE ICOUNT ICOUNTLEVEL if INFINITY infinity
  infinityf inline INPUT int INTCLEAR integral integral_B INTENABLE INTERRUPT INTREAD INTSET INVERSE
  INVERTDISPLAY isascii issetugid KernelFrame KERNELSTACKSIZE L_ctermid L_cuserid L_tmpnam LBEG LCOUNT LEND
  likely localeconv long LOW lowByte lrand48 LSBFIRST M1A M1B M2A M2B MAXFLOAT mem_clib_calloc mem_clib_malloc
  memccpy_P memcmp_P MEMCPY memcpy_P MEMCTL memmem_P MEMMOVE MEMORYMODE micros millis MINSIGSTKSZ MISO MOSI MR
  mrand48 MSBFIRST mutable namespace NAN Network NetworkEventCb new NFDBITS noexcept noInterrupts NOP
  NORMALDISPLAY not NSIG ntohl ntohs NULL nullptr OCT offsetof OK ONHIGH ONLOW OnReceiveCb operator optarg or
  OUTPUT output output_B P_tmpdir PAGEADDR pause PENDING PI Pin_encoderA Pin_encoderB present_angleS1
  present_angleS2 present_angleS3 present_angleS4 previous_error previous_error_B printf_P private PROGMEM
  protected PS psramAddToHeap psramFound psramInit PSTR public PULLDOWN PULLUP pxContainer quad radians rand
  random readline readline_B requires REQUIRESALARMS REQUIRESNEW RER resetEncoder resetEncoderA resetEncoderB
  return RISING RSR RX RX1 RX2 SAR SCK SCL SCOMPARE1 SDA SeekCur SeekEnd SeekSet SEGREMAP sei SERIAL Serial
  Serial0 Serial1 Serial2 SerialClkSrc SerialMode servo1 servo2 servo3 servo4 set_Front_color SETCOMPINS
  SETCONTRAST SETHIGHCOLUMN SETLOWCOLUMN SETMULTIPLEX SETPRECHARGE SETSEGMENTREMAP SETSTARTLINE SETVCOMDETECT
  SH1106 short sizeof SMEMCPY snprintf_P SPI sprintf_P sq SS st_atime st_ctime st_mtime state_on_Line
  state_on_Line_B static static_assert static_cast STATUS status_resetYaw180 std stderr stdin stdout
  strcasecmp_P strcat_P strcmp_P strcpy_P strdupa strlen_P strncasecmp_P strncat_P strncmp_P strncpy_P strndupa
  strnlen_P strstr_P strtodf struct suboptarg switch SWITCHCAPVCC T0 T1 T2 T3 T4 T5 T6 T7 T8 T9 tcs tcsAvailable
  temperatureRead template testSPIRAM this throw timeradd timerclear timercmp timerisset timersub tmpfile
  toascii true try TX TX1 TX2 typedef typename tzname u_char u_int u_long u_short uint ulong union unlikely
  unsigned UserFrame ushort using va_arg va_copy va_end va_list va_start VECBASE vhangup void voidFuncPtr
  voidFuncPtrArg volatile voltage_sensor VSPI wait WDTLB WEOF while WHITE WINDOWBASE WINDOWSTART Wire Wire1
  WITLB word WSR XCJOIN XSR`

// Free for a function (C++ overloads it), but not for a variable.
const takenForVariables = `
  a64l abort abs access acos acosf acosh acoshf acoshl acosl adjtime alarm aligned_alloc analog analogRead
  analogSetWidth analogWrite aot arc4random_buf asctime asin asinf asinh asinhf asinhl asinl asiprintf asprintf
  at_quick_exit atan atan2 atan2f atan2l atanf atanh atanhf atanhl atanl atexit atof atoff atoi atol atoll
  attachInterrupt auto bcmp bcopy bk bsearch btMemRelease btMemReleased btowc btStartMode bttosbt bzero calloc
  cbrt cbrtf cbrtl ceil ceilf ceill cfree chdir chmod chown chroot clear_pixel clearerr close confstr copysign
  copysignf copysignl cos cosf cosh coshf coshl cosl creat crypt ctermid ctime cuserid daemon delay
  detachInterrupt difftime digitalRead digitalWrite diprintf disableLoopWDT div dprintf draw_pixel drem dremf
  dtostrf dup dup2 dup3 duplocale eaccess enableCore0WDT enableCore1WDT enableInterrupt enableLoopWDT encrypt
  endusershell erand48 erf erfc erfcf erfcl erff erfl euidaccess execl execle execlp execlpe execv execve execvp
  execvpe exit exp exp10 exp10f exp2 exp2f exp2l expf expl explicit_bzero expm1 expm1f expm1l fabs fabsf fabsl
  faccessat fchdir fchmod fchmodat fchown fchownat fclose fcntl fd fdatasync fdim fdimf fdiml fdopen feedLoopWDT
  feof ferror fexecve fflush ffs ffsl ffsll fgetc fgetpos fgets fgetwc fgetws fileno finite finitef finitel
  fiprintf fiscanf flock flockfile floor floorf floorl fls flsl flsll fma fmaf fmal fmax fmaxf fmaxl fmemopen
  fmin fminf fminl fmod fmodf fmodl fopen fopencookie fpathconf fpclassify fprintf fpurge fputc fputs fputwc
  fputws fread free freelocale freopen frexp frexpf frexpl fscanf fseek fseeko fsetpos fstat fstatat fsync ftell
  ftello ftruncate ftrylockfile funlockfile funopen futimens futimes futimesat fwide fwprintf fwrite fwscanf
  gamma gammaf getc getcwd getdist getdomainname getentropy getenv getgroups gethostname getitimer getLocalTime
  getopt getpass getpeereid getpgid gets getsid getsubopt gettimeofday getw getwc getwd gmtime hypot hypotf
  hypotl ilogb ilogbf ilogbl imaxabs imaxdiv in in_pullup index init initArduino initstate initVariant ioctl
  iruserok isalnum isAlpha isalpha isAlphaNumeric isAscii isatty isblank iscanf iscntrl isControl isDigit
  isdigit isfinite isGraph isgraph isgreater isgreaterequal isinf isinff isless islessequal islessgreater
  islower isLowerCase isnan isnanf isnormal isprint isPrintable isPunct ispunct isSpace isspace isunordered
  isupper isUpperCase isWhitespace isxdigit itoa j0 j0f j1 j1f jn jnf jrand48 kill killpg l64a labs lchown
  lcong48 ldexp ldexpf ldexpl ldiv lerp lgamma lgammaf lgammal link linkat llabs lldiv llrint llrintf llrintl
  llround llroundf llroundl lltoa localtime lockf log log10 log10f log10l log1p log1pf log1pl log2 log2f log2l
  logb logbf logbl logf logl loop lrint lrintf lrintl lround lroundf lroundl lseek ltoa lutimes makeWord malloc
  map max mblen mbtowc memccpy memchr memcmp memcpy memmem memmove memrchr memset min mkdir mkdirat mkdtemp
  mkfifo mkfifoat mknodat mkostemp mkostemps mkstemp mkstemps mktemp mktime modf modff modfl motor mstosbt MT
  nan nanf nanl nanosleep nearbyint nearbyintf nearbyintl neopixelWrite newlocale nextafter nextafterf
  nextafterl nexttoward nexttowardf nexttowardl nice nkp_i2c_present nkp_pwm_write noTone nrand48 nstosbt
  on_exit open open_memstream open_wmemstream openat out pathconf pathToFileName pclose perror PID_set_Max
  PID_set_Max_B PID_set_Min PID_set_Min_B PID_set_Pin PID_set_Pin_B pinMode pipe pipe2 poll popen posix_memalign
  pow pow10 pow10f powf powl pread printf ps_calloc ps_malloc ps_realloc pselect psignal pulseIn pulseInLong
  putc putchar putenv puts putw putwc putwchar pwrite qsort quick_exit raise randomSeed rawmemchr read
  Read_Color_TCS readDistance readlink readlinkat realloc reallocarray reallocf realpath remainder remainderf
  remainderl remove remquo remquof remquol rename renameat revoke rewind rgbLedWrite rindex rint rintf rintl
  rmdir round roundf roundl rpmatch rresvport Run_PID Run_PID_B Run_PID_readSum ruserok sbintime_getsec sbrk
  scalbln scalblnf scalblnl scalbn scalbnf scalbnl scanf secure_getenv seed48 select serialEventRun servo
  servo_moving servo_run setbuffer setCalibrate setCalibrate_B setdtablesize setenv setgroups sethostname
  setitimer setSensitive_B setSensitive_F setstate settimeofday setToneChannel setup shiftIn shiftOut sig2str
  sin sincos sincosf sinf sinh sinhf sinhl sinl siprintf siscanf sl sleep sniprintf snprintf sprintf sqrt sqrtf
  sqrtl sr srand srand48 srandom sscanf stat stpcpy stpncpy str2sig strcasecmp strcasestr strcat strchr
  strchrnul strcmp strcoll strcpy strcspn strdup strerror strftime strlcat strlcpy strlen strlwr strncasecmp
  strncat strncmp strncpy strndup strnlen strnstr strpbrk strptime strrchr strsep strsignal strspn strstr strtod
  strtof strtoimax strtok strtol strtold strtoll strtoul strtoull strtoumax strupr strverscmp strxfrm swab
  swprintf swscanf symlink symlinkat sync sysconf system tan tanf tanh tanhf tanhl tanl tcgetpgrp tcsetpgrp
  tempnam tgamma tgammaf tgammal time timerAlarm timerBegin timerEnd timerRead timerReadMicros timerReadMillis
  timerRestart timerStart timerStop timerWrite timingsafe_bcmp tmpnam toAscii tolower toLowerCase tone touchRead
  touchSetConfig touchSetTiming toupper toUpperCase trunc truncate truncf truncl tstosbt ttyname tvtosbt tzset
  ualarm ulltoa ultoa umask ungetc ungetwc unlink unlinkat unsetenv uselocale usleep ustosbt utimensat utimes
  utoa vasiprintf vasprintf wcpcpy wcpncpy wcrtomb wctob wctomb wctrans wctype wcwidth wprintf write wscanf y0
  y0f y1 y1f yield yn ynf`

// B101, BIT3, LEDC_TIMER_0, uint8_t, PRId32
const families = /^(B[01]{1,8}|BIT\d+|(ADC|BT|CLKOUT|DEVICE|EMAC|ESP|ETH|ETS|GEOMETRY|GPIO|HTTP|I2C|I2S|IP|LEDC|NOTE|RMT|SERIAL|SOC|SPI|TCS34725|TEXT|TIMER|TOUCH|TWAI|UART|WIFI|WL)_\w+|\w+_t|PRI[a-zX]\w+)$/
const names = text => new Set(text.trim().split(/\s+/))
const functionNames = names(taken)
const variableNames = new Set([...functionNames, ...names(takenForVariables)])

export function isPbideName(name, kind = 'variable') {
  return (kind === 'function' ? functionNames : variableNames).has(name) || families.test(name)
}
