# Stage 1 - Build React application
FROM node:22-bookworm-slim AS builder

WORKDIR /app

COPY package.json package-lock.json ./

RUN npm ci

COPY . .

ARG VITE_API_URL=http://localhost:8080
ARG VITE_SOCKET_URL=http://localhost:8080
ARG VITE_RAZORPAY_KEY=""

ENV VITE_API_URL=${VITE_API_URL}
ENV VITE_SOCKET_URL=${VITE_SOCKET_URL}
ENV VITE_RAZORPAY_KEY=${VITE_RAZORPAY_KEY}

RUN npm run build

# Stage 2 - Serve application using Nginx
FROM nginx:alpine

COPY --from=builder /app/dist /usr/share/nginx/html

COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]