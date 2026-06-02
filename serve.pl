use strict;
use warnings;
use IO::Socket::INET;
$| = 1;

my $root = "C:/Users/13/Downloads/yikeshow-prototype";
my %mime = (
  ".html" => "text/html; charset=utf-8",
  ".css"  => "text/css; charset=utf-8",
  ".js"   => "text/javascript; charset=utf-8",
  ".svg"  => "image/svg+xml",
  ".png"  => "image/png",
  ".jpg"  => "image/jpeg",
  ".ico"  => "image/x-icon",
);

my $port = 4181;
my $server = IO::Socket::INET->new(
  LocalPort => $port, Proto => "tcp", Listen => 5, Reuse => 1
) or die "Cannot listen on $port: $!\n";
print "Server ready http://localhost:$port/\n";

while (my $client = $server->accept()) {
  my $line = <$client>;
  next unless $line;
  my ($method, $path) = split " ", $line;
  $path =~ s/\?.*//;
  $path = "/index.html" if $path eq "/";
  $path =~ s/\.\.//g;
  my $file = "$root$path";
  $file =~ tr!/!\\!;
  if (-f $file) {
    open my $fh, "<:raw", $file or do { print $client "HTTP/1.0 500\r\n\r\n"; next };
    my $data = do { local $/; <$fh> };
    close $fh;
    my ($ext) = $file =~ /(\.[^.]+)$/;
    my $ct = $mime{$ext} || "application/octet-stream";
    my $len = length($data);
    print $client "HTTP/1.0 200 OK\r\nContent-Type: $ct\r\nContent-Length: $len\r\nConnection: close\r\n\r\n$data";
  } else {
    print $client "HTTP/1.0 404 Not Found\r\nContent-Type: text/plain\r\nConnection: close\r\n\r\n404";
  }
  close $client;
}
