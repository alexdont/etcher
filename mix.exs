defmodule Etcher.MixProject do
  use Mix.Project

  @version "0.30.0"
  @description "Annotation overlay for Fresco viewers in Phoenix. Draw shapes on `<Fresco.canvas>` and `<FrescoStrip.viewer>`; annotations live inside the host's extensions map and travel with the .fresco file (canvas) or the strip's serialized state."
  @source_url "https://github.com/alexdont/etcher"

  def project do
    [
      app: :etcher,
      version: @version,
      description: @description,
      elixir: "~> 1.18",
      start_permanent: Mix.env() == :prod,
      deps: deps(),
      package: package(),
      docs: docs()
    ]
  end

  def application do
    [extra_applications: [:logger]]
  end

  defp deps do
    [
      # OPEN TO THE END OF 0.x from 0.17, on purpose: a new Fresco reaches a
      # host through `mix deps.update fresco`, with no release of this package
      # in between. Fresco keeps every 0.x release additive (new attributes
      # and handle methods, nothing this package uses renamed or removed) and
      # a breaking change goes out as 1.0.0, which this requirement does not
      # admit. The older lines stay named, each with a patch segment (a
      # two-part `~> 0.5` would itself run to 1.0), so a host locked on one
      # is not forced up.
      {:fresco,
       "~> 0.5.9 or ~> 0.6.0 or ~> 0.7.0 or ~> 0.8.0 or ~> 0.9.0 or ~> 0.10.0 or ~> 0.11.0 or ~> 0.12.0 or ~> 0.13.0 or ~> 0.14.0 or ~> 0.15.0 or ~> 0.16.0 or >= 0.17.0 and < 1.0.0"},
      {:phoenix_live_view, "~> 1.1"},
      {:phoenix_html, "~> 4.0"},
      {:jason, "~> 1.4"},
      {:ex_doc, "~> 0.39", only: :dev, runtime: false}
    ]
  end

  defp package do
    [
      name: "etcher",
      maintainers: ["Alexander Don"],
      licenses: ["MIT"],
      links: %{"GitHub" => @source_url},
      files: ~w(lib priv mix.exs README.md LICENSE CHANGELOG.md)
    ]
  end

  defp docs do
    [
      name: "Etcher",
      source_ref: "v#{@version}",
      source_url: @source_url,
      main: "Etcher",
      extras: ["README.md", "CHANGELOG.md", "LICENSE"]
    ]
  end
end
