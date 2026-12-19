# Build stage
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Copy only the main project file first for better layer caching
COPY Overcooked.API.csproj ./
RUN dotnet restore Overcooked.API.csproj

# Copy remaining source files
COPY . ./
RUN dotnet publish Overcooked.API.csproj -c Release -o /app/publish --no-restore

# Runtime stage
FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app/publish .

RUN apt-get update && apt-get install -y --no-install-recommends libgssapi-krb5-2 && rm -rf /var/lib/apt/lists/*
RUN mkdir -p /app/state /home/app/.aspnet/DataProtection-Keys && chown -R app:app /app/state /home/app/.aspnet
USER app
ENV ASPNETCORE_ENVIRONMENT=Production ASPNETCORE_URLS=http://+:8080
EXPOSE 8080

ENTRYPOINT ["dotnet", "Overcooked.API.dll"]
