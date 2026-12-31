FROM alpine:3.23
RUN apk add --no-cache tectonic python3 ca-certificates
ENV TECTONIC_CACHE_DIR=/opt/tectonic PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY shim.tex preload.py ./
# Downloads are kept between builds, so changing preload.py does not repeat them all.
RUN --mount=type=cache,id=tectonic,target=/downloads \
  TECTONIC_CACHE_DIR=/downloads python3 preload.py && rm preload.py \
  && cp -r /downloads /opt/tectonic && chmod -R a+rX /opt/tectonic
# LaTeX's prepared start-up file (24 MB). Without it, every compile would build
# its own, which is slow and larger than the file size limit allows.
RUN mkdir /opt/home && cp -r /root/.cache /opt/home/ && chmod -R a+rX /opt/home \
  && test -n "$(ls /opt/home/.cache/Tectonic/formats/*.fmt)"
# Reads the text of uploaded PDFs. After the slow steps, so changing it does not repeat them.
RUN apk add --no-cache poppler-utils
COPY server.py ./
RUN adduser -D -H compiler
USER compiler
EXPOSE 8080
CMD ["python3", "server.py"]
