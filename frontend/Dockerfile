FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci
COPY . .

ARG VITE_API_BASE_URL=/api
ARG VITE_APP_URL=
ARG VITE_INSCRIPTION_URL=
ARG VITE_INSCRIPTION_PATH=/rejoindre/cma-grand-bassam
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_APP_URL=$VITE_APP_URL
ENV VITE_INSCRIPTION_URL=$VITE_INSCRIPTION_URL
ENV VITE_INSCRIPTION_PATH=$VITE_INSCRIPTION_PATH

RUN npm run build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
